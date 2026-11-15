"""Source-aware route inventory and role-specific user journeys (no network)."""
import re
import json
from pathlib import Path
from full_scenarios import extend, maintenance

ROOT = Path(__file__).resolve().parents[2]


def cached_inventory():
    path = Path(__file__).resolve().parent / 'api-inventory.json'
    if not path.exists():
        raise ValueError('API source and cached inventory are missing. Run --init inside the application repository first.')
    return json.loads(path.read_text(encoding='utf-8'))


def resource_names():
    if not (ROOT / 'src/lib/server/resources').exists():
        return sorted({row['endpoint'].split('/')[3] for row in cached_inventory()
                       if row['endpoint'].startswith('/api/resources/')})
    names = set()
    for file in (ROOT / 'src/lib/server/resources').glob('*.ts'):
        if file.name in ('index.ts', 'types.ts', 'timeline.ts', 'files.ts'):
            continue
        source = file.read_text(encoding='utf-8')
        for block in re.finditer(r'export const \w+:\s*Record<string,\s*ResourceDef>\s*=\s*\{(.*?)^\};', source, re.M | re.S):
            for match in re.finditer(r'^  (?:"([\w-]+)"|([\w-]+)):\s*', block[1], re.M):
                names.add(match[1] or match[2])
    return sorted(names | {'unittypes'})


def inventory():
    if not (ROOT / 'src/app/api').exists():
        return cached_inventory()
    rows = []
    for file in sorted((ROOT / 'src/app/api').rglob('route.ts')):
        source = file.read_text(encoding='utf-8')
        path = '/api/' + file.parent.relative_to(ROOT / 'src/app/api').as_posix()
        methods = re.findall(r'export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b', source)
        if 'export { handler as GET' in source:
            methods = ['GET', 'POST']
        paths = [path]
        if '[resource]' in path:
            paths = [path.replace('[resource]', n) for n in resource_names()]
        if '[type]' in path:
            paths = [path.replace('[type]', t) for t in ['occupancy', 'maintenance', 'parking', 'payment', 'visitor']]
        if '[key]' in path:
            paths = [path.replace('[key]', k) for k in ['company-profile', 'condo-info', 'currency-tax', 'notification-settings', 'unit-status-colors']]
        role = 'resident' if '/mobile/' in path else 'admin'
        if '/mobile/staff' in path:
            role = 'staff'
        if '/auth/' in path or path.endswith(('/login', '/staff-login', '/health', '/register')):
            role = 'authentication/public'
        for concrete in paths:
            for method in sorted(set(methods)):
                rows.append({'method': method, 'endpoint': concrete, 'role': role,
                             'source': file.relative_to(ROOT).as_posix()})
    return rows


def step(path, shape='object', method='GET', **extra):
    return {'path': path, 'method': method, 'expect': [200], 'shape': shape, **extra}


def journey(feature, steps, weight=1, **extra):
    return {'feature': feature, 'weight': weight, 'steps': steps, **extra}


def defaults():
    resident = [
        journey('Resident Home', [step('/api/mobile/home', required=['resident.id']), step('/api/mobile/me', required=['id'])], 5),
        journey('Billing', [step('/api/mobile/bills', required=['bills']), step('/api/mobile/payment-methods', 'array')], 3),
        journey('Payment Portal Availability', [step('/api/mobile/payment-portal', required=['enabled'])]),
        journey('Service Requests', [step('/api/mobile/requests?group=maintenance', 'array'), step('/api/mobile/requests?group=laundry', 'array'), step('/api/mobile/requests?group=cleaning', 'array')], 3),
        journey('Control', [step('/api/mobile/controls', required=['controllers'])], 2),
        journey('Amenities and Bookings', [step('/api/mobile/amenities', 'array'), step('/api/mobile/bookings', 'array')], 2),
        journey('Visitor Invitations', [step('/api/mobile/invites', 'array')], 2),
        journey('Resident Notifications', [step('/api/mobile/notifications', 'array')], 2),
        journey('Service Request Submission', [step('/api/mobile/requests', method='POST', expect=[201], required=['id', 'code'], body={'group': 'maintenance', 'type': 'Other', 'description': 'BENCH {{runId}} {{unique}}'})], 1, writes=True),
        journey('Visitor Create and Cancel', [step('/api/mobile/invites', method='POST', expect=[201], required=['id'], capture={'passId': 'id'}, body={'visitType': 'Guest', 'name': 'BENCH {{unique}}', 'date': '{{today}}'}), step('/api/mobile/invites/{{vars.passId}}', method='DELETE', required=['id'])], 1, writes=True),
    ]
    resident.extend([
        journey('Booking Create and Cancel', [
            step('/api/mobile/bookings', method='POST', expect=[201], required=['id'], capture={'bookingId': 'id'},
                 body={'amenityId': '{{account.amenityId}}', 'date': '{{account.bookingDate}}', 'start': '10:00', 'end': '11:00', 'guests': 1, 'note': 'BENCH {{unique}}'}),
            step('/api/mobile/bookings/{{vars.bookingId}}', method='DELETE', required=['id']),
        ], writes=True, requiresFixture='amenityId'),
        journey('Payment Submission', [
            step('/api/mobile/payments', method='POST', expect=[201], required=['id'], equals={'status': 'Pending'},
                 multipart={'kind': 'invoice', 'billId': '{{account.invoiceId}}', 'paymentMethodId': '{{account.paymentMethodId}}', 'reference': 'BENCH {{unique}}'}),
            step('/api/mobile/bills', required=['bills']),
        ], writes=True, once=True, requiresFixture='invoiceId'),
        journey('Control Command', [step('/api/mobile/controls', method='POST', expect=[200],
            body={'deviceId': '{{account.deviceId}}', 'on': True, 'requestId': '{{unique}}'},
            equals={'status': 'succeeded', 'reportedState': True})], writes=True, requiresFixture='deviceId', requiresCapability='modbusSimulator'),
    ])
    staff = [
        journey('Staff Task List', [step('/api/mobile/staff/requests?all=true', 'array')], 5),
        journey('Staff Notifications', [step('/api/mobile/staff/notifications', required=['notifications', 'unreadCount'])], 3),
        journey('Staff Inventory', [step('/api/mobile/staff/inventory', 'array'), step('/api/mobile/staff/inventory?type=requests', 'array')], 2),
        journey('Staff Visitors', [step('/api/mobile/staff/visitors', 'array')], 2),
        journey('Staff Notification Read', [step('/api/mobile/staff/notifications', method='PATCH', body={}, required=['ok'])], 1, writes=True),
        journey('Staff Task Completion', [
            step('/api/mobile/staff/requests?all=true&status=Pending', 'array'),
            step('/api/mobile/staff/requests', method='PATCH', body={'id': '{{account.taskId}}', 'status': 'In Progress'}, equals={'status': 'In Progress'}),
            step('/api/mobile/staff/requests', method='POST', body={'id': '{{account.taskId}}', 'status': 'Completed'}, equals={'status': 'Completed'}),
        ], 2, writes=True, once=True, requiresFixture='taskId'),
    ]
    admin = [
        journey('Admin Dashboard', [step('/api/dashboard')], 5),
        journey('Admin Notifications', [step('/api/notifications', 'array')], 2),
        journey('Controller Management', [step('/api/controllers', required=['controllers'])], 2),
        journey('Service Assignment Options', [step('/api/service-tasks/options')]),
        journey('Building Scene', [step('/api/buildings/{{account.buildingId}}/scene', required=['units'])], requiresFixture='buildingId'),
        journey('Admin Task Assignment', [step('/api/resources/work-orders', method='POST', expect=[201], required=['id'],
            body={'task': 'BENCH {{unique}}', 'location': 'Benchmark building', 'category': 'Other', 'staffId': '{{staffId}}'})], writes=True, requiresRole='staff'),
        journey('Admin Lookup CRUD', [
            step('/api/resources/request-types', method='POST', expect=[201], required=['id'], capture={'createdId': 'id'}, body={'name': 'BENCH {{unique}}', 'category': 'Maintenance', 'status': 'Active'}),
            step('/api/resources/request-types/{{vars.createdId}}', method='GET', required=['id']),
            step('/api/resources/request-types/{{vars.createdId}}', method='PATCH', required=['id'], body={'description': 'BENCH updated {{unique}}'}),
            step('/api/resources/request-types/{{vars.createdId}}', method='DELETE', equals={'ok': True}),
        ], writes=True),
    ]
    for name in resource_names():
        admin.append(journey('Admin ' + name, [
            step('/api/resources/' + name + '?take=100', 'array', capture={'recordId': '0.id'}),
            step('/api/resources/' + name + '/{{vars.recordId}}', when='vars.recordId', required=['id']),
        ]))
    for name in ['occupancy', 'maintenance', 'parking', 'payment', 'visitor']:
        admin.append(journey('Report ' + name, [step('/api/reports/' + name, 'array')]))
    for key in ['company-profile', 'condo-info', 'currency-tax', 'notification-settings', 'unit-status-colors']:
        admin.append(journey('Settings ' + key, [step('/api/settings/' + key)]))
    extend(resident, staff, admin, step, journey)
    return {'resident': resident, 'staff': staff, 'admin': admin}


def maintenance_defaults():
    return maintenance(step, journey)
