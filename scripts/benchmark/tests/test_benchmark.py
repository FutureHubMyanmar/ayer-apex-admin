import json
import re
import sys
import tempfile
import unittest
import zipfile
from unittest.mock import patch
import contextlib
import io
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog import defaults, inventory, resource_names
import catalog
from run import allocation, validate
from run import main
from xlsx_report import Stats, build_report, route_pattern, workbook


class BenchmarkTests(unittest.TestCase):
    def test_standalone_generator_uses_bundled_inventory(self):
        expected = inventory()
        with tempfile.TemporaryDirectory() as tmp, patch.object(catalog, 'ROOT', Path(tmp)):
            self.assertEqual(inventory(), expected)
            self.assertIn('units', resource_names())

    def test_interactive_count_for_500_users_without_network(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            config = {'baseUrl': 'https://test.example', 'ramp': 60, 'hold': 600, 'drain': 30,
                      'timeout': 10, 'p95_ms': 1000, 'error_rate': .01, 'thinkMin': 2, 'thinkMax': 5,
                      'writes': True, 'roleWeights': {'resident': 80, 'staff': 16, 'admin': 4}, 'journeys': defaults()}
            accounts = []
            for role, n in [('resident', 400), ('staff', 80), ('admin', 20)]:
                for i in range(n):
                    accounts.append({'role': role, 'phone': f'09999{i:06}', 'code': f'STAFF-{i}',
                                     'email': f'admin{i}@example.invalid', 'password': 'test-only',
                                     'id': f'{role}-{i}', 'buildingId': 'test-building'})
            cp, ap = folder / 'config.json', folder / 'accounts.json'
            cp.write_text(json.dumps(config))
            ap.write_text(json.dumps(accounts))
            output = io.StringIO()
            with patch.object(sys, 'argv', ['run.py', '--config', str(cp), '--accounts', str(ap), '--dry-run']), patch('builtins.input', return_value='500') as prompt, contextlib.redirect_stdout(output):
                self.assertEqual(main(), 0)
                prompt.assert_called_once()
            self.assertIn('Concurrent users: 500', output.getvalue())
            self.assertIn('No traffic sent', output.getvalue())

    def test_real_route_inventory_and_default_coverage(self):
        for role, choices in defaults().items():
            self.assertEqual(len(choices), len({j['feature'] for j in choices}), f'duplicate {role} scenario')
        rows = inventory()
        self.assertIn('unit-types', resource_names())
        self.assertIn('resident-types', resource_names())
        self.assertIn('gym-bookings', resource_names())
        self.assertIn('event-bookings', resource_names())
        self.assertFalse({'defaults', 'include', 'orderBy', 'where'} & set(resource_names()))
        self.assertIn(('POST', '/api/mobile/requests'), {(r['method'], r['endpoint']) for r in rows})
        self.assertIn(('PUT', '/api/resources/units/[id]'), {(r['method'], r['endpoint']) for r in rows})
        self.assertGreater(len(rows), 200)

    def test_allocation_and_distinct_accounts(self):
        self.assertEqual(allocation(500, {'resident': 80, 'staff': 16, 'admin': 4}), {'resident': 400, 'staff': 80, 'admin': 20})
        self.assertEqual(sum(allocation(7, {'resident': 80, 'staff': 16, 'admin': 4}).values()), 7)
        cfg = {'baseUrl': 'https://test.example', 'ramp': 1, 'hold': 10, 'drain': 1, 'timeout': 10,
               'p95_ms': 1000, 'error_rate': .01, 'thinkMin': 2, 'thinkMax': 5, 'writes': True,
               'roleWeights': {'resident': 1}, 'journeys': defaults()}
        with self.assertRaisesRegex(ValueError, 'unique resident'):
            validate(cfg, [{'role': 'resident', 'phone': '091', 'password': 'x'}], 500)
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            validate(cfg, [{'role': 'resident', 'phone': '091', 'password': 'x'},
                           {'role': 'resident', 'phone': '+9591', 'password': 'x'}], 2)
        cfg['writes'] = False
        _, users, journeys = validate(cfg, [{'role': 'resident', 'phone': '091', 'password': 'x'}], 1)
        self.assertEqual(len(users), 1)
        self.assertTrue(all(not j.get('writes') for choices in journeys.values() for j in choices))

    def test_patterns_and_histograms(self):
        self.assertTrue(re.match(route_pattern('/api/auth/[...nextauth]'), '/api/auth/callback/credentials'))
        self.assertTrue(re.match(route_pattern('/api/resources/units/[id]'), '/api/resources/units/[id]'))
        self.assertFalse(re.match(route_pattern('/api/mobile/bills'), '/api/mobile/bills-extra'))
        stats = Stats()
        for n in range(1, 101):
            stats.add(n + .1, n == 100)
        self.assertEqual(stats.percentile(.95), 96)
        self.assertEqual(stats.failed, 1)

    def report_fixture(self, folder, exit_code=0, failure=False, max_users=2):
        start = 1700000000
        meta = {'runId': 'synthetic-test-only', 'baseUrl': 'http://test.invalid', 'ramp': 1,
                'hold': 10, 'drain': 1, 'hold_start': start + 1, 'users': 2, 'roles': {'resident': 2},
                'p95_ms': 1000, 'error_rate': .01, 'writes': False, 'exit_code': exit_code,
                'inventory': [{'method': 'GET', 'endpoint': '/api/mobile/bills', 'role': 'resident', 'source': 'test'},
                              {'method': 'POST', 'endpoint': '/api/mobile/payments', 'role': 'resident', 'source': 'test'}],
                'configured': [['GET', '/api/mobile/bills']],
                'features': [{'role': 'resident', 'feature': 'Billing'}, {'role': 'resident', 'feature': 'Unvisited'}]}
        (folder / 'run.json').write_text(json.dumps(meta))
        points = []
        def point(metric, sec, value, tags=None):
            points.append({'type': 'Point', 'metric': metric, 'data': {'value': value, 'tags': tags or {}, 'time': datetime.fromtimestamp(start + sec, timezone.utc).isoformat()}})
        point('bench_start', 0, start)
        point('bench_sessions', 0, 2, {'role': 'resident'})
        for n in range(13):
            point('vus', n, max_users)
        for n in range(2, 11):
            point('bench_latency', n, 20.1, {'phase': 'steady', 'role': 'resident', 'feature': 'Billing', 'method': 'GET', 'endpoint': '/api/mobile/bills', 'success': 'false' if failure else 'true', 'status': '500' if failure else '200'})
        (folder / 'raw.ndjson').write_text('\n'.join(json.dumps(p) for p in points))

    def test_report_valid_xlsx_no_credentials_and_partial_status(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            self.report_fixture(folder)
            path, result = build_report(folder)
            self.assertEqual(result, 'PASS')
            with zipfile.ZipFile(path) as z:
                self.assertIsNone(z.testzip())
                for name in z.namelist():
                    ET.fromstring(z.read(name))
                self.assertIn(b'NEEDS SCENARIO / FIXTURE', z.read('xl/worksheets/sheet6.xml'))
                self.assertIn(b'NOT EXERCISED', z.read('xl/worksheets/sheet2.xml'))
            self.report_fixture(folder, exit_code=130)
            self.assertEqual(build_report(folder)[1], 'INCOMPLETE')
            self.report_fixture(folder, failure=True)
            self.assertEqual(build_report(folder)[1], 'FAIL')
            self.report_fixture(folder, max_users=1)
            self.assertEqual(build_report(folder)[1], 'FAIL')

    def test_excel_strings_cannot_be_formulas(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'report.xlsx'
            workbook(path, [('Test', [['Name', 'Value'], ['=UNTRUSTED()', 10]])])
            with zipfile.ZipFile(path) as z:
                xml = z.read('xl/worksheets/sheet1.xml')
                self.assertNotIn(b'<f>', xml)
                self.assertIn(b'=UNTRUSTED()', xml)


if __name__ == '__main__':
    unittest.main()
