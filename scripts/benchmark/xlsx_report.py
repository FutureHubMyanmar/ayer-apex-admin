"""Portable Excel reporting using Python's standard library; no pip packages needed.

Latency histograms use 1 ms ceilings, so percentiles have <1 ms quantization error.
Raw k6 NDJSON remains available for independent analysis.
"""
import csv
import json
import math
import re
import zipfile
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape


class Stats:
    def __init__(self):
        self.n = self.failed = 0
        self.total = self.maximum = 0.0
        self.histogram = Counter()

    def add(self, value, failed):
        self.n += 1
        self.failed += int(failed)
        self.total += value
        self.maximum = max(value, self.maximum)
        self.histogram[math.ceil(value)] += 1

    def percentile(self, p):
        if not self.n:
            return None
        target, count = math.ceil(self.n * p), 0
        for bucket, size in sorted(self.histogram.items()):
            count += size
            if count >= target:
                return bucket

    def values(self, seconds):
        return [self.n, self.failed, self.failed / self.n if self.n else None,
                self.n / seconds if seconds else None,
                self.total / self.n if self.n else None, self.percentile(.5),
                self.percentile(.95), self.percentile(.99), self.maximum if self.n else None]


HEADERS = ['Requests', 'Failed', 'Error rate', 'RPS', 'Mean ms', 'p50 ms', 'p95 ms', 'p99 ms', 'Max ms']


def route_pattern(route):
    parts = re.split(r'(\[[^]]+\])', route)
    return '^' + ''.join(('.+' if p.startswith('[...') else '[^/]+') if p.startswith('[') else re.escape(p) for p in parts) + '$'


def column(n):
    text = ''
    while n:
        n, r = divmod(n - 1, 26)
        text = chr(65 + r) + text
    return text


def workbook(path, sheets):
    """Write typed values, styled tables, filters, widths and frozen headers."""
    ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    relationships = []
    types = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
             '<Default Extension="xml" ContentType="application/xml"/>',
             '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
             '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>']
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        book_sheets = []
        for index, (name, rows) in enumerate(sheets, 1):
            if len(rows) > 1048576:
                raise ValueError(f'{name}: exceeds Excel row limit')
            cols = max(map(len, rows), default=1)
            widths = []
            for c in range(cols):
                width = min(65, max(16, max((len(str(r[c])) for r in rows[:250] if c < len(r) and r[c] is not None), default=10) + 2))
                widths.append(f'<col min="{c+1}" max="{c+1}" width="{width}" customWidth="1"/>')
            xml_rows = []
            for number, row in enumerate(rows, 1):
                cells = []
                for c, value in enumerate(row, 1):
                    if value is None:
                        continue
                    numeric = isinstance(value, (int, float))
                    label = str(rows[0][c - 1]).lower() if c <= len(rows[0]) else ''
                    fraction = 'error rate' in label or 'failure fraction' in label or name == 'Summary' and len(row) > 1 and 'error rate' in str(row[0]).lower()
                    style = 1 if number == 1 else 3 if numeric and fraction else 4 if isinstance(value, int) else 2 if numeric else 0
                    ref = f'{column(c)}{number}'
                    if isinstance(value, (int, float)) and math.isfinite(value):
                        cells.append(f'<c r="{ref}" s="{style}"><v>{value}</v></c>')
                    else:
                        # inlineStr ensures strings starting with = never become formulas.
                        text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', str(value))[:32767]
                        cells.append(f'<c r="{ref}" s="{style}" t="inlineStr"><is><t xml:space="preserve">{escape(text)}</t></is></c>')
                xml_rows.append(f'<row r="{number}">{"".join(cells)}</row>')
            dimension = f'A1:{column(cols)}{max(1, len(rows))}'
            z.writestr(f'xl/worksheets/sheet{index}.xml', f'<worksheet xmlns="{ns}"><dimension ref="{dimension}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>{"".join(widths)}</cols><sheetData>{"".join(xml_rows)}</sheetData><autoFilter ref="{dimension}"/></worksheet>')
            book_sheets.append(f'<sheet name="{escape(name)}" sheetId="{index}" r:id="rId{index}"/>')
            relationships.append(f'<Relationship Id="rId{index}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{index}.xml"/>')
            types.append(f'<Override PartName="/xl/worksheets/sheet{index}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>')
        relationships.append(f'<Relationship Id="rId{len(sheets)+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>')
        z.writestr('xl/workbook.xml', f'<workbook xmlns="{ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>{"".join(book_sheets)}</sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ''.join(relationships) + '</Relationships>')
        z.writestr('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + ''.join(types) + '</Types>')
        z.writestr('xl/styles.xml', f'<styleSheet xmlns="{ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')


def build_report(folder, server_metrics=None):
    folder = Path(folder)
    meta = json.loads((folder / 'run.json').read_text(encoding='utf-8'))
    groups, endpoints, totals = defaultdict(Stats), defaultdict(Stats), defaultdict(Stats)
    contracts = defaultdict(Stats)
    timeline, journey_stats = defaultdict(Stats), defaultdict(Stats)
    errors, skipped, sessions, script_errors = Counter(), Counter(), Counter(), Counter()
    vus, gauge, first, last, last_event, invalid = [], [], None, None, None, 0
    raw = folder / 'raw.ndjson'
    if raw.exists():
        with raw.open(encoding='utf-8') as source:
            for line in source:
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    invalid += 1
                    continue
                if record.get('type') != 'Point':
                    continue
                data, metric = record['data'], record['metric']
                tags, value = data.get('tags') or {}, data['value']
                stamp = datetime.fromisoformat(data['time'].replace('Z', '+00:00')).timestamp()
                last_event = stamp if last_event is None else max(last_event, stamp)
                if metric == 'bench_start':
                    meta['hold_start'] = value + meta['ramp']
                elif metric == 'vus':
                    vus.append(value)
                    gauge.append((stamp, value))
                elif metric == 'bench_sessions':
                    sessions[tags.get('role', '')] += value
                elif metric == 'bench_script_errors':
                    script_errors[(tags.get('role', ''), tags.get('feature', ''))] += value
                elif metric == 'bench_skipped':
                    skipped[(tags.get('method'), tags.get('endpoint'))] += value
                elif metric == 'bench_journey':
                    journey_stats[(tags.get('phase'), tags.get('role'), tags.get('feature'))].add(value, tags.get('success') != 'true')
                elif metric == 'bench_latency':
                    first = stamp if first is None else min(first, stamp)
                    last = stamp if last is None else max(last, stamp)
                    phase, role, feature = (tags.get(k, '') for k in ['phase', 'role', 'feature'])
                    method, route, status = (tags.get(k, '') for k in ['method', 'endpoint', 'status'])
                    failed = tags.get('success') != 'true'
                    if tags.get('kind') == 'contract':
                        contracts[(phase, role, feature, method, route)].add(value, failed)
                        if failed:
                            errors[(role, feature, method, route, status, 'CONTRACT_MISMATCH')] += 1
                        continue
                    totals[phase].add(value, failed)
                    groups[(phase, role, feature)].add(value, failed)
                    endpoints[(phase, role, feature, method, route)].add(value, failed)
                    timeline[(int(stamp // 10) * 10, phase)].add(value, failed)
                    if failed:
                        errors[(role, feature, method, route, status, tags.get('error', ''))] += 1
    duration = max(0, (last or 0) - (first or 0))
    steady = totals['steady']
    planned_end = meta['hold_start'] + meta['hold']
    reached_end = last_event is not None and last_event >= planned_end - 2
    steady_gauges = [v for t, v in gauge if meta['hold_start'] + 2 <= t < planned_end - 2]
    held_target = bool(steady_gauges) and min(steady_gauges) >= meta['users']
    completed = meta.get('exit_code') == 0 and reached_end
    enough_users = sum(sessions.values()) >= meta['users'] and max(vus, default=0) >= meta['users']
    features_pass = all(s.percentile(.95) < meta['p95_ms'] and s.failed / s.n < meta['error_rate'] for k, s in groups.items() if k[0] == 'steady')
    passing = completed and held_target and enough_users and steady.n > 0 and not script_errors and features_pass and steady.percentile(.95) < meta['p95_ms'] and steady.failed / steady.n < meta['error_rate']
    verdict = 'PASS' if passing else 'FAIL' if completed else 'INCOMPLETE'
    summary = [['Metric', 'Value'], ['Result', verdict], ['Run ID', meta['runId']], ['Target', meta['baseUrl']],
               ['Requested concurrent users', meta['users']], ['Peak observed VUs', max(vus) if vus else 'Not observed'],
               ['Authenticated distinct VUs', sum(sessions.values())], ['Full steady window completed', str(completed)],
               ['Target maintained in sampled steady window', str(held_target)],
               ['Planned steady seconds', meta['hold']], ['Steady requests', steady.n],
               ['Steady achieved RPS', steady.n / meta['hold'] if completed else 'Unavailable for incomplete run'],
               ['Steady error rate fraction', steady.failed / steady.n if steady.n else 'Not measured'],
               ['Steady p95 ms', steady.percentile(.95)], ['Steady p99 ms', steady.percentile(.99)],
               ['Configured p95 limit ms', meta['p95_ms']], ['Configured error rate limit', meta['error_rate']],
               ['Role allocation', json.dumps(meta['roles'])], ['Writes enabled', str(meta['writes'])],
               ['k6 exit code', meta.get('exit_code')], ['Scenario script errors', sum(script_errors.values())],
               ['Ignored malformed raw lines', invalid], ['Generator', meta.get('generator', '')],
               ['Method', 'Protocol-level virtual users with independent identities and think time; not browser rendering or human users.'],
               ['Percentiles', 'Histogram ceiling at 1 ms resolution; <1 ms quantization error.'],
               ['API coverage', 'Configured and executed routes are separated below. Coverage does not imply passing business correctness.'],
               ['Verdict scope', 'PASS refers to measured configured user journeys, not all API methods. Review unconfigured and unvisited API Coverage rows.'],
               ['CPU and memory', 'Server CPU/RAM are unavailable unless a server-metrics.csv is supplied; generator CPU is not server CPU.']]
    feature_rows = [['Phase', 'Role', 'Feature'] + HEADERS + ['Meets SLO']]
    endpoint_rows = [['Phase', 'Role', 'Feature', 'Method', 'Endpoint'] + HEADERS]
    for key, stat in sorted(groups.items()):
        seconds = meta['hold'] if key[0] == 'steady' and completed else meta['ramp'] if key[0] == 'ramp' else max(meta['drain'], (last or planned_end) - planned_end) if key[0] == 'drain' else duration
        meets = 'PASS' if stat.percentile(.95) < meta['p95_ms'] and stat.failed / stat.n < meta['error_rate'] else 'FAIL'
        feature_rows.append(list(key) + stat.values(seconds) + [meets])
    measured_features = {(k[1], k[2]) for k in groups if k[0] == 'steady'}
    for item in meta.get('features', []):
        if (item['role'], item['feature']) not in measured_features:
            feature_rows.append(['steady', item['role'], item['feature']] + [0, 0] + [None] * 7 + ['NOT EXERCISED'])
    for key, stat in sorted(endpoints.items()):
        seconds = meta['hold'] if key[0] == 'steady' and completed else meta['ramp'] if key[0] == 'ramp' else max(meta['drain'], (last or planned_end) - planned_end) if key[0] == 'drain' else duration
        endpoint_rows.append(list(key) + stat.values(seconds))
    cover = [['Method', 'Endpoint', 'Role hint', 'Business requests', 'Failed business', 'Skipped steps', 'Coverage', 'Source', 'Contract requests', 'Failed contracts', 'Plan state', 'Plan reason']]
    configured = set(tuple(x) for x in meta['configured'])
    for row in meta['inventory']:
        method, route = row['method'], row['endpoint']
        pattern = route_pattern(route)
        matching = [s for k, s in endpoints.items() if k[3] == method and re.match(pattern, k[4])]
        contract_matching = [s for k, s in contracts.items() if k[3] == method and re.match(pattern, k[4])]
        cn, cf = sum(s.n for s in contract_matching), sum(s.failed for s in contract_matching)
        n, f = sum(s.n for s in matching), sum(s.failed for s in matching)
        is_configured = any(m == method and re.match(pattern, r) for m, r in configured)
        skips = sum(v for (m, r), v in skipped.items() if m == method and re.match(pattern, r))
        state = 'EXECUTED' if n else 'CONTRACT ONLY' if cn else 'CONFIGURED NOT REACHED' if is_configured else 'DISABLED / MISSING FIXTURE'
        planned = next((r for r in meta.get('coverage_plan', []) if r['method'] == method and r['endpoint'] == route), {})
        cover.append([method, route, row['role'], n, f, skips, state, row['source'], cn, cf, planned.get('state', ''), planned.get('reason', '')])
    all_api = all(r[3] - r[4] + r[8] - r[9] > 0 for r in cover[1:])
    if meta.get('require_all') and not all_api:
        verdict = 'INCOMPLETE' if not completed or any(r[3] + r[8] == 0 for r in cover[1:]) else 'FAIL'
        summary[1][1] = verdict
    summary += [['Inventory method/route pairs', len(cover)-1], ['Executed inventory pairs', sum(r[3] + r[8] > 0 for r in cover[1:])],
                ['All API execution check', 'COMPLETE' if all_api else 'INCOMPLETE / FAILED'],
                ['Contract scope', 'Expected read-only / forbidden responses are separate from successful business latency and RPS.'],
                ['Maintenance scope', 'Backup and monthly invoice generation run after all concurrent users stop; not steady workload.']]
    times = [['Bucket start UTC', 'Phase'] + HEADERS]
    for (stamp, phase), stat in sorted(timeline.items()):
        times.append([datetime.fromtimestamp(stamp, __import__('datetime').timezone.utc).isoformat(), phase] + stat.values(10))
    jr = [['Phase', 'Role', 'Feature', 'Journeys', 'Failed journeys', 'Failure fraction', 'Journeys per second', 'Mean incl think ms', 'p50 ms', 'p95 ms', 'p99 ms', 'Max ms']]
    for key, stat in sorted(journey_stats.items()):
        jr.append(list(key) + stat.values(meta['hold'] if key[0] == 'steady' and completed else duration))
    failures = [['Role', 'Feature', 'Method', 'Endpoint', 'HTTP status', 'Error category', 'Count']]
    failures.extend(list(k) + [v] for k, v in sorted(errors.items()))
    failures.extend([r, f, '', '', '', 'SCENARIO SCRIPT ERROR / MISSING FIXTURE', n] for (r, f), n in sorted(script_errors.items()))
    metrics = [['Timestamp UTC', 'CPU percent', 'Memory percent', 'Memory used MB', 'Load 1m', 'Disk used percent']]
    if server_metrics and Path(server_metrics).exists():
        with open(server_metrics, encoding='utf-8-sig', newline='') as file:
            for row in csv.DictReader(file):
                stamp = datetime.fromisoformat(row['timestamp'].replace('Z', '+00:00')).timestamp()
                if stamp < meta['hold_start'] - meta['ramp'] or last_event is not None and stamp > last_event:
                    continue
                metrics.append([row['timestamp']] + [float(row[k]) if row.get(k) else None for k in ['cpu_percent', 'memory_percent', 'memory_used_mb', 'load_1m', 'disk_used_percent']])
        if len(metrics) == 1:
            metrics.append(['No server samples overlap the benchmark window; check clock synchronization and CSV timestamps.'])
    else:
        metrics.append(['Not provided; run monitor.py on the application EC2 and supply --server-metrics.'])
    target = folder / 'benchmark.xlsx'
    contract_rows = [['Phase', 'Role', 'Feature', 'Method', 'Endpoint'] + HEADERS]
    contract_rows.extend(list(k) + s.values(duration) for k, s in sorted(contracts.items()))
    workbook(target, [('Summary', summary), ('Features', feature_rows), ('Endpoints', endpoint_rows),
                      ('Journeys', jr), ('Timeline', times), ('API Coverage', cover), ('Contracts', contract_rows), ('Failures', failures), ('Server Metrics', metrics)])
    return target, verdict
