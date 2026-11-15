import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog import defaults, maintenance_defaults, inventory, resource_names
from run import coverage_plan, enabled_maintenance, validate
from full_scenarios import resource_payloads


class FullCoverageTests(unittest.TestCase):
    def config(self):
        return dict(baseUrl='http://localhost:3000', roleWeights=dict(resident=1, staff=1, admin=1),
                    ramp=1, hold=10, drain=1, timeout=15, p95_ms=1000, thinkMin=0, thinkMax=0,
                    error_rate=.01, writes=True, disposableTestDatabase=True,
                    capabilities={k: True for k in ['demoPayments', 'modbusSimulator', 'firebasePush', 'monthlyBilling', 'backupDownload', 'backupRestore']},
                    journeys=defaults(), maintenance=maintenance_defaults())

    def accounts(self):
        fixtures = {k: 'fixture' for k in ['buildingId', 'amenityId', 'invoiceId', 'paymentMethodId', 'bookingDate', 'demoInvoiceId', 'deviceId',
                    'taskId', 'visitorPassId', 'webTaskId', 'fcmToken', 'fixtureUnitId', 'fixtureResidentId', 'fixtureStaffId', 'modbusHost', 'auditLogId', 'name']}
        return [dict(fixtures, role=r, id=r, phone='09912345678', code='BENCH', email=r+'@example.invalid', password='testpassword', modbusPort=1502)
                for r in ['resident', 'staff', 'admin']]

    def test_every_api_has_implemented_scenario(self):
        cfg = self.config()
        roles, users, journeys = validate(cfg, self.accounts(), 3)
        plan = coverage_plan(cfg, roles, journeys, enabled_maintenance(cfg, roles))
        self.assertTrue(len(plan) >= 400)
        self.assertEqual([], [r for r in plan if r['state'] != 'READY'])
        self.assertEqual(set(resource_names()) - {'access-logs'}, set(resource_payloads()))

    def test_external_capability_exclusions_are_visible(self):
        cfg = self.config()
        cfg['capabilities']['firebasePush'] = False
        roles, _, journeys = validate(cfg, self.accounts(), 3)
        plan = coverage_plan(cfg, roles, journeys, enabled_maintenance(cfg, roles))
        rows = [r for r in plan if r['endpoint'].endswith('/staff/test-push')]
        self.assertEqual(rows[0]['state'], 'DISABLED / MISSING FIXTURE')

    def test_restore_requires_disposable_database_flag(self):
        cfg = self.config()
        cfg['disposableTestDatabase'] = False
        with self.assertRaisesRegex(ValueError, 'entire DB'):
            validate(cfg, self.accounts(), 3)

    def test_staff_and_mobile_tasks_do_not_share_one_time_fixture(self):
        cfg = self.config()
        mobile = next(j for j in cfg['journeys']['staff'] if j['feature'] == 'Staff Task Completion')
        web = next(j for j in cfg['journeys']['staff'] if j['feature'] == 'Staff Web Assigned Task')
        self.assertTrue(mobile['once'] and web['once'])
        self.assertIn('account.taskId', str(mobile))
        self.assertIn('account.webTaskId', str(web))


if __name__ == '__main__':
    unittest.main()
