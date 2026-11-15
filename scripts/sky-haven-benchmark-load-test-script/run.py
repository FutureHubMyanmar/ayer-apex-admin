#!/usr/bin/env python3
"""Interactive Sky Haven concurrency benchmark. Requires Python 3.10+ and k6."""
import argparse
import json
import math
import os
import platform
import random
import re
import shutil
import signal
import subprocess
import sys
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from catalog import ROOT, defaults, inventory, maintenance_defaults
from xlsx_report import build_report
ROLES = ('resident', 'staff', 'admin')


def allocation(count, weights):
    if not weights or any(k not in ROLES or not isinstance(v, (int, float)) or not math.isfinite(v) or v < 0 for k, v in weights.items()) or sum(weights.values()) <= 0:
        raise ValueError('roleWeights must contain nonnegative resident/staff/admin weights')
    raw = {k: count * weights.get(k, 0) / sum(weights.values()) for k in ROLES}
    result = {k: int(v) for k, v in raw.items()}
    order = sorted(ROLES, key=lambda k: raw[k] - result[k], reverse=True)
    for role in order[:count - sum(result.values())]:
        result[role] += 1
    return result


def initialize():
    cfg = HERE / 'config.example.json'
    config = {'baseUrl': 'https://YOUR-TEST-DOMAIN', 'roleWeights': {'resident': 80, 'staff': 16, 'admin': 4},
              'ramp': 60, 'hold': 600, 'drain': 30, 'thinkMin': 2, 'thinkMax': 5,
              'timeout': 15, 'p95_ms': 1000, 'error_rate': .01, 'writes': True,
              'disposableTestDatabase': False,
              'capabilities': {'demoPayments': False, 'modbusSimulator': False, 'firebasePush': False,
                               'monthlyBilling': False, 'backupDownload': False, 'backupRestore': False},
              'maintenance': maintenance_defaults(), 'journeys': defaults()}
    cfg.write_text(json.dumps(config, indent=2, ensure_ascii=False), encoding='utf-8')
    rows = inventory()
    (HERE / 'api-inventory.json').write_text(json.dumps(rows, indent=2), encoding='utf-8')
    templates = [{'role': role, **j} for role, choices in config['journeys'].items() for j in choices]
    templates += [{'role': 'admin', 'phase': 'maintenance', **j} for j in config['maintenance']]
    (HERE / 'scenario-templates.json').write_text(json.dumps(templates, indent=2), encoding='utf-8')
    return cfg


def validate(config, accounts, count):
    url = urlsplit(config.get('baseUrl', ''))
    if url.scheme not in ('http', 'https') or not url.hostname or 'YOUR-' in url.netloc or url.username or url.password or url.path not in ('', '/') or url.query or url.fragment:
        raise ValueError('baseUrl must be the real test origin, without /api, credentials or query string')
    for name in ['ramp', 'hold', 'drain', 'timeout', 'p95_ms']:
        if not isinstance(config[name], (int, float)) or not math.isfinite(config[name]) or config[name] <= 0:
            raise ValueError(f'{name} must be positive')
    if not 0 <= config['thinkMin'] <= config['thinkMax'] or not 0 < config['error_rate'] < 1:
        raise ValueError('Invalid think-time range or error_rate')
    roles = allocation(count, config['roleWeights'])
    if config.get('capabilities', {}).get('backupRestore') and not config.get('disposableTestDatabase'):
        raise ValueError('backupRestore replaces the entire DB. Set disposableTestDatabase=true only for the dedicated disposable benchmark deployment.')
    users, seen = [], set()
    for role in ROLES:
        available = [a for a in accounts if a.get('role') == role]
        if len(available) < roles[role]:
            raise ValueError(f"Need {roles[role]} unique {role} accounts; only {len(available)} available. Seed test accounts or adjust roleWeights.")
        for account in available[:roles[role]]:
            key = 'phone' if role == 'resident' else 'code' if role == 'staff' else 'email'
            if not account.get(key) or not account.get('password'):
                raise ValueError(f'{role} account requires {key} and password')
            identity = str(account[key]).strip().lower()
            if role == 'resident':
                identity = ''.join(c for c in identity if c.isdigit())
                if identity.startswith('959'):
                    identity = '0' + identity[2:]
                if not identity:
                    raise ValueError('Resident phone must contain digits')
            if (role, identity) in seen:
                raise ValueError(f'Duplicate {role} account; each VU requires a unique identity')
            seen.add((role, identity))
            users.append(account)
    journeys = {}
    for role in ROLES:
        role_accounts = [a for a in users if a['role'] == role]
        choices = [j for j in config['journeys'].get(role, []) if (config['writes'] or not j.get('writes'))
                   and (not j.get('requiresCapability') or config.get('capabilities', {}).get(j['requiresCapability']))
                   and (not j.get('requiresRole') or roles.get(j['requiresRole'], 0))
                   and (not j.get('requiresFixture') or bool(role_accounts) and all(a.get(j['requiresFixture']) for a in role_accounts))]
        if roles[role] and not choices:
            raise ValueError(f'No enabled journeys for {role}')
        for j in choices:
            if j.get('webAuth') and any(not a.get('email') for a in role_accounts):
                raise ValueError('Staff Web Assigned Task requires seeded linked staff web accounts with email/password')
            if not j.get('feature') or not isinstance(j.get('weight'), (int, float)) or j['weight'] <= 0 or not j.get('steps'):
                raise ValueError('Every journey needs feature, positive weight and steps')
            if sum(other.get('feature') == j['feature'] for other in choices) != 1:
                raise ValueError(f"Duplicate feature within {role}: {j['feature']}")
            for s in j['steps']:
                if not s.get('path', '').startswith('/api/') or '[' in s['path']:
                    raise ValueError(f"Resolve route fixtures with {{{{account.id}}}} or captures: {s.get('path')}")
                if not config['writes'] and s.get('method', 'GET') not in ('GET', 'HEAD'):
                    raise ValueError(f"Mutation must be marked writes=true: {j['feature']}")
                for fixture in re.findall(r'\{\{account\.([^}]+)\}\}', json.dumps(s)):
                    for account in (a for a in users if a['role'] == role):
                        current = account
                        for key in fixture.split('.'):
                            current = current.get(key) if isinstance(current, dict) else None
                        if current is None or current == '':
                            raise ValueError(f"{role} account needs fixture {fixture} for {j['feature']}")
                if '{{staffId}}' in json.dumps(s) and any(not a.get('id') for a in users if a['role'] == 'staff'):
                    raise ValueError('Staff account needs database id for admin task assignment')
        journeys[role] = choices
    random.Random(42).shuffle(users)
    return roles, users, journeys


def enabled_maintenance(config, roles):
    return [j for j in config.get('maintenance', []) if roles.get('admin') and
            (config['writes'] or not j.get('writes')) and
            (not j.get('requiresCapability') or config.get('capabilities', {}).get(j['requiresCapability']))]


def coverage_plan(config, roles, journeys, maintenance):
    """Reconcile every exported method/route against runnable scenarios."""
    from xlsx_report import route_pattern
    active = [(role, j) for role, choices in journeys.items() if roles[role] for j in choices]
    active += [('admin', j) for j in maintenance]
    all_scenarios = [(role, j) for role, choices in config['journeys'].items() for j in choices]
    all_scenarios += [('admin', j) for j in config.get('maintenance', [])]
    def matches(row, j):
        return any(s.get('method', 'GET') == row['method'] and re.match(route_pattern(row['endpoint']), re.sub(r'\{\{[^}]+\}\}', '[id]', s['path'].split('?')[0])) for s in j['steps'])
    rows = []
    for row in inventory():
        enabled = [j for _, j in active if matches(row, j)]
        known = [(r, j) for r, j in all_scenarios if matches(row, j)]
        if '/auth/' in row['endpoint'] or row['endpoint'].endswith(('/mobile/login', '/mobile/staff-login')):
            state, reason = 'READY', 'Authentication lifecycle'
        elif enabled:
            state, reason = 'READY', '; '.join(j['feature'] for j in enabled)
        elif known:
            state = 'DISABLED / MISSING FIXTURE'
            reason = '; '.join(f"{j['feature']} (role={r}, capability={j.get('requiresCapability', '-')}, fixture={j.get('requiresFixture', '-')})" for r, j in known)
        else:
            state, reason = 'NO SCENARIO', 'Application route has no implemented journey'
        rows.append({**row, 'state': state, 'reason': reason})
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--init', action='store_true', help='Generate example config, inventory and scenario templates; no traffic')
    parser.add_argument('--config', type=Path, default=None)
    parser.add_argument('--accounts', type=Path, default=None)
    parser.add_argument('--users', type=int)
    parser.add_argument('--base-url')
    parser.add_argument('--hold', type=int, help='Steady time in seconds')
    parser.add_argument('--ramp', type=int)
    parser.add_argument('--server-metrics', type=Path)
    parser.add_argument('--report', type=Path, help='Regenerate report from existing run directory, no traffic')
    parser.add_argument('--dry-run', action='store_true', help='Validate accounts/configuration and inventory, no traffic')
    parser.add_argument('--require-all', action='store_true', help='Refuse to start unless every inventoried API has an enabled scenario')
    args = parser.parse_args()
    if args.report:
        path, result = build_report(args.report, args.server_metrics)
        print(f'{result}: {path}')
        return 0
    if args.init:
        print(f'Created {initialize()}; copy to config.local.json and edit target URL.')
        return 0
    cfg_file = args.config
    if cfg_file is None:
        cfg_file = HERE / 'config.local.json' if (HERE / 'config.local.json').exists() else (HERE / 'config.json' if (HERE / 'config.json').exists() else HERE / 'config.example.json')
    config = json.loads(cfg_file.read_text(encoding='utf-8-sig')) if cfg_file.exists() else json.loads(initialize().read_text(encoding='utf-8'))
    if args.base_url:
        config['baseUrl'] = args.base_url
    if 'YOUR-' in config['baseUrl'] and not args.dry_run:
        config['baseUrl'] = input('Test server URL (https://...): ').strip()
    count = args.users if args.users is not None else int(input('Concurrent users (e.g. 500): ').strip())
    if count < 1 or count > 100000:
        raise ValueError('Concurrent users must be 1..100000')
    for name in ['hold', 'ramp']:
        if getattr(args, name) is not None:
            config[name] = getattr(args, name)
    acc_file = args.accounts
    if acc_file is None:
        acc_file = HERE / 'accounts.local.json' if (HERE / 'accounts.local.json').exists() else (HERE / 'accounts.json' if (HERE / 'accounts.json').exists() else HERE / 'accounts.example.json')
    if not acc_file.exists():
        raise ValueError(f'Accounts file not found. Create {HERE / "accounts.local.json"}')
    accounts = json.loads(acc_file.read_text(encoding='utf-8-sig'))
    if not isinstance(accounts, list):
        raise ValueError('accounts file must contain a JSON array')
    roles, users, journeys = validate(config, accounts, count)
    maintenance = enabled_maintenance(config, roles)
    coverage = coverage_plan(config, roles, journeys, maintenance)
    pending = [r for r in coverage if r['state'] != 'READY']
    print(f'API plan: {len(coverage) - len(pending)}/{len(coverage)} ready; {len(pending)} disabled or missing fixtures.')
    for row in pending:
        print(f"  {row['method']} {row['endpoint']}: {row['reason']}")
    if args.require_all and pending:
        raise ValueError('--require-all: enable the listed capabilities and provide fixtures before running.')
    config['baseUrl'] = config['baseUrl'].rstrip('/')
    print(f'Target: {config["baseUrl"]}\nConcurrent users: {count}, roles: {roles}\nRamp: {config["ramp"]}s, steady: {config["hold"]}s, drain: {config["drain"]}s\nThink time: {config["thinkMin"]}..{config["thinkMax"]}s per step, writes: {config["writes"]}')
    if args.dry_run:
        print(f'VALID: {sum(len(v) for v in journeys.values())} journeys; {len(inventory())} inventoried method/route pairs. No traffic sent.')
        return 0
    executable = shutil.which('k6')
    if not executable:
        raise ValueError('Install k6 and make it available in PATH. See README_MM.md.')
    run_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S') + '-' + os.urandom(3).hex()
    folder = HERE / 'results' / run_id
    folder.mkdir(parents=True)
    private = folder / 'plan.private.json'
    private_accounts = folder / 'users.private.json'
    plan = {**config, 'userCount': len(users), 'journeys': journeys, 'maintenance': maintenance, 'runId': run_id}
    private.write_text(json.dumps(plan), encoding='utf-8')
    os.chmod(private, 0o600)
    private_accounts.write_text(json.dumps(users), encoding='utf-8')
    os.chmod(private_accounts, 0o600)
    configured = sorted({(s.get('method', 'GET'), re.sub(r'\{\{[^}]+\}\}', '[id]', s['path'].split('?')[0])) for role, choices in journeys.items() if roles[role] for j in choices for s in j['steps']})
    configured += [(s.get('method', 'GET'), re.sub(r'\{\{[^}]+\}\}', '[id]', s['path'].split('?')[0])) for j in maintenance for s in j['steps']]
    info = {k: v for k, v in config.items() if k not in ('journeys', 'maintenance')}
    info.update({'users': count, 'roles': roles, 'runId': run_id, 'inventory': inventory(), 'configured': configured,
                 'features': [{'role': role, 'feature': j['feature']} for role, choices in journeys.items() if roles[role] for j in choices],
                 'coverage_plan': coverage, 'require_all': args.require_all,
                 'generator': platform.platform(), 'k6_version': subprocess.check_output([executable, 'version'], text=True).strip(),
                 'hold_start': time.time() + config['ramp']})
    env = {**os.environ, 'BENCH_PLAN': str(private.resolve()), 'BENCH_ACCOUNTS': str(private_accounts.resolve()), 'K6_NO_USAGE_REPORT': 'true'}
    process = None
    try:
        command = [executable, 'run', '--out', f'json={folder / "raw.ndjson"}', str(HERE / 'engine.js')]
        process = subprocess.Popen(command, env=env, start_new_session=os.name != 'nt', creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == 'nt' else 0)
        info['exit_code'] = process.wait()
    except KeyboardInterrupt:
        print('\nStopping load; exporting partial benchmark...')
        if process:
            if os.name == 'nt':
                process.send_signal(signal.CTRL_BREAK_EVENT)
            else:
                os.killpg(process.pid, signal.SIGINT)
            try:
                process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
        info['exit_code'] = 130
    finally:
        private.unlink(missing_ok=True)
        private_accounts.unlink(missing_ok=True)
        (folder / 'run.json').write_text(json.dumps(info, indent=2), encoding='utf-8')
    path, verdict = build_report(folder, args.server_metrics)
    print(f'\n{verdict}\nExcel report: {path}\nRaw measurements: {folder / "raw.ndjson"}')
    return 0 if verdict == 'PASS' else 1


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (ValueError, OSError, KeyError, json.JSONDecodeError) as error:
        print(f'Benchmark setup error: {error}', file=sys.stderr)
        sys.exit(2)
