"""Reviewed payloads for the application's complete route surface.

Only records created by a journey are mutated/deleted. Denied operations are
explicit contract checks, not successful CRUD benchmarks.
"""


def resource_payloads():
    name = 'BENCH {{unique}}'
    unit = '{{account.fixtureUnitId}}'
    resident = '{{account.fixtureResidentId}}'
    staff = '{{account.fixtureStaffId}}'
    lookup = {k: {'name': name} for k in ['resident-types', 'staff-types', 'document-types', 'payment-types', 'request-types']}
    lookup.update({
        'buildings': {'name': name},
        'floors': {'buildingId': '{{account.buildingId}}', 'name': name},
        'units': {'unitNumber': name, 'buildingId': '{{account.buildingId}}'},
        'facilities': {'name': name}, 'unit-types': {'name': name}, 'unittypes': {'name': name},
        'payment-methods': {'name': name, 'type': 'Bank Transfer'},
        'utility-bill-types': {'name': name, 'rate': 10},
        'residents': {'name': name, 'unitId': unit, 'email': 'resident.{{unique}}@example.invalid'},
        'family-members': {'name': name, 'relation': 'Sibling', 'residentId': resident},
        'move-requests': {'type': 'Move In', 'residentName': name, 'unitId': unit, 'date': '{{today}}'},
        'invoices': {'unitId': unit, 'residentId': resident, 'dueDate': '{{tomorrow}}', 'items': [{'description': name, 'quantity': 1, 'unitPrice': 1000}]},
        'maintenance-fees': {'unitId': unit, 'amount': 1000, 'month': 'Benchmark', 'dueDate': '{{tomorrow}}'},
        'utility-bills': {'unitId': unit, 'amount': 1000, 'month': 'Benchmark', 'dueDate': '{{tomorrow}}'},
        'late-fees': {'amount': 100, 'daysLate': 1},
        'payments': {'residentId': resident, 'paymentMethodId': '{{account.paymentMethodId}}', 'amount': 1000, 'reference': name},
        'refunds': {'unitId': unit, 'residentId': resident, 'amount': 100, 'reason': name},
        'expenses': {'category': 'Maintenance', 'description': name, 'amount': 100},
        'financial-reports': {'name': name, 'type': 'Monthly', 'periodStart': '{{today}}', 'periodEnd': '{{tomorrow}}'},
        'technicians': {'name': name, 'specialty': 'Electrical'},
        'maintenance-requests': {'unitId': unit, 'category': 'Other', 'description': name},
        'work-orders': {'task': name, 'location': 'Benchmark', 'category': 'Other'},
        'preventive-tasks': {'equipment': name, 'location': 'Benchmark', 'frequency': 'Monthly', 'nextDue': '{{tomorrow}}'},
        'complaints': {'residentId': resident, 'unitId': unit, 'subject': name},
        'parking-slots': {'code': 'BP-{{unique}}', 'zone': 'Benchmark'},
        'vehicles': {'ownerName': name, 'plateNumber': 'BP-{{unique}}', 'unitId': unit},
        'guest-parking': {'guestName': name, 'plateNumber': 'BG-{{unique}}', 'hostUnitId': unit},
        'parking-fees': {'amount': 1000},
        'visitors': {'name': name, 'unitId': unit},
        'visitor-passes': {'visitorName': name, 'hostUnitId': unit, 'validFrom': '{{today}}', 'validTo': '{{tomorrow}}'},
        'deliveries': {'company': name, 'item': 'Benchmark parcel', 'unitId': unit},
        'visitor-approvals': {'visitorName': name, 'hostUnitId': unit},
        'amenities': {'title': name},
        'announcements': {'title': name, 'content': name}, 'notices': {'title': name},
        'broadcasts': {'title': name}, 'feedback': {'residentId': resident, 'unitId': unit, 'subject': name},
        'panoramas': {'title': name, 'fileId': '{{vars.fileId}}', 'unitId': unit},
        'staff': {'name': name, 'mobilePassword': 'Bench-Test-Password-123'},
        'attendance': {'staffId': staff},
        'shifts': {'staffId': staff, 'date': '{{today}}', 'startTime': '09:00', 'endTime': '17:00'},
        'documents': {'name': name, 'fileId': '{{vars.fileId}}'},
        'users': {'name': name, 'email': 'user.{{unique}}@example.invalid', 'password': 'Bench-Test-Password-123'},
        'roles': {'name': name, 'permissions': []},
    })
    for kind in ['gym', 'pool', 'meeting', 'event']:
        lookup[kind + '-bookings'] = {'residentId': resident, 'unitId': unit, 'startAt': '{{today}}', 'endAt': '{{tomorrow}}'}
    return lookup


def extend(resident, staff, admin, step, journey):
    resident += [journey('Password Change and Restore', [
        step('/api/mobile/password', method='POST', body={'current': '{{account.password}}', 'next': '{{account.password}}-bench'}, required=['token'], tokenFrom='token'),
        step('/api/mobile/me', required=['id']),
        step('/api/mobile/password', method='POST', body={'current': '{{account.password}}-bench', 'next': '{{account.password}}'}, required=['token'], tokenFrom='token'),
    ], writes=True, once=True)]
    # A separate bill prevents collision with the pending bank-transfer journey.
    resident += [journey('Demo Payment OTP and Confirmation', [
        step('/api/mobile/payment-portal', method='POST', body={'kind': 'invoice', 'billId': '{{account.demoInvoiceId}}'}, expect=[201], required=['sessionId', 'checkoutPath'], capture={'checkoutId': 'sessionId', 'checkoutPath': 'checkoutPath'}),
        step('/api/mobile/payment-portal/{{vars.checkoutId}}', required=['status']),
        step('/api/payment/demo', method='POST', body={'token': '{{vars.checkoutToken}}', 'action': 'view'}, required=['status']),
        step('/api/payment/demo', method='POST', body={'token': '{{vars.checkoutToken}}', 'action': 'otp', 'phone': '09912345678'}, required=['demoOtp'], capture={'otp': 'demoOtp'}),
        step('/api/payment/demo', method='POST', body={'token': '{{vars.checkoutToken}}', 'action': 'confirm', 'otp': '{{vars.otp}}'}, equals={'status': 'Completed', 'paymentStatus': 'Completed'}),
        step('/api/mobile/payment-portal/{{vars.checkoutId}}', equals={'status': 'Completed'}),
    ], writes=True, once=True, requiresCapability='demoPayments', requiresFixture='demoInvoiceId')]
    staff += [
        journey('Staff Inventory Submission', [step('/api/mobile/staff/inventory', method='POST', expect=[201], required=['id'], body={'itemName': 'BENCH {{unique}}', 'category': 'Electrical', 'quantityRequested': 1, 'unit': 'pcs', 'urgency': 'Normal', 'reason': 'Benchmark'})], writes=True, once=True),
        journey('Staff Visitor Check In and Out', [
            step('/api/mobile/staff/visitors?lookup={{account.visitorPassId}}', required=['id']),
            step('/api/mobile/staff/visitors', method='POST', body={'id': '{{account.visitorPassId}}', 'action': 'check-in'}, equals={'status': 'Checked In'}),
            step('/api/mobile/staff/visitors', method='POST', body={'id': '{{account.visitorPassId}}', 'action': 'check-out'}, equals={'status': 'Checked Out'}),
        ], writes=True, once=True, requiresFixture='visitorPassId'),
        journey('Staff Logout and Sign In', [
            step('/api/mobile/staff-logout', method='POST', body={}, equals={'ok': True}, pauseAfter=1.2),
            step('/api/mobile/staff-login', method='POST', body={'code': '{{account.code}}', 'password': '{{account.password}}'}, required=['token'], tokenFrom='token'),
        ], writes=True, once=True),
        journey('Staff Web Assigned Task', [
            step('/api/staff/requests', 'array'),
            step('/api/staff/requests', method='PATCH', body={'id': '{{account.webTaskId}}', 'status': 'In Progress'}, equals={'status': 'In Progress'}),
            step('/api/staff/requests', method='PATCH', body={'id': '{{account.webTaskId}}', 'status': 'Completed'}, equals={'status': 'Completed'}),
        ], writes=True, once=True, webAuth=True, requiresFixture='webTaskId'),
        journey('Staff Firebase Registration and Test Push', [
            step('/api/mobile/staff/fcm-token', method='POST', body={'fcmToken': '{{account.fcmToken}}', 'platform': 'android'}, equals={'ok': True}),
            step('/api/mobile/staff/test-push', method='POST', body={}, equals={'ok': True}),
        ], writes=True, once=True, requiresCapability='firebasePush', requiresFixture='fcmToken'),
    ]
    admin += [
        journey('Server Readiness and Information', [step('/api/health', equals={'status': 'ok'}), step('/api/server-info', required=['addresses'])]),
        journey('Admin Notification Read', [step('/api/notifications', method='PATCH', body={}, equals={'ok': True})], writes=True),
        journey('Self Registration', [step('/api/register', method='POST', expect=[201], body={'name': 'BENCH {{unique}}', 'email': 'register.{{unique}}@example.invalid', 'password': 'Bench-Test-Password-123'}, equals={'ok': True, 'active': False})], writes=True, once=True),
        journey('Building Layout Save', [step('/api/buildings/{{account.buildingId}}/layout', method='PUT', body={'layoutCols': 6, 'layoutRows': 4, 'floorHeight': 3, 'units': []}, equals={'ok': True})], writes=True, once=True),
        journey('File Upload and Download', [upload(step), step('/api/files/{{vars.fileId}}?download=1', shape=None, contentEquals='Sky Haven benchmark fixture\n')], writes=True, once=True),
        journey('Controller Lifecycle', [
            step('/api/controllers', method='POST', expect=[201], body={'name': 'BENCH {{unique}}', 'ip': '{{account.modbusHost}}', 'port': '{{account.modbusPort}}', 'unitId': 1}, capture={'controllerId': 'controller.id'}, required=['controller.id']),
            step('/api/controllers/{{vars.controllerId}}', required=['controller.id']),
            step('/api/controllers/{{vars.controllerId}}', method='PATCH', body={'name': 'BENCH updated {{unique}}'}, required=['controller.id']),
            step('/api/controllers/{{vars.controllerId}}/devices', method='POST', expect=[201], body={'name': 'BENCH relay', 'coilAddress': 100}, capture={'deviceId': 'device.id'}, required=['device.id']),
            step('/api/controllers/{{vars.controllerId}}/devices/{{vars.deviceId}}', method='PATCH', body={'name': 'BENCH relay updated'}, required=['device.id']),
            step('/api/controllers/{{vars.controllerId}}/devices/batch', method='POST', required=['devices']),
            step('/api/controllers/{{vars.controllerId}}/test', method='POST', body={'deviceId': '{{vars.deviceId}}', 'on': True}, equals={'status': 'succeeded', 'actualState': True}),
            step('/api/controllers/{{vars.controllerId}}/logs', required=['logs']),
            step('/api/controllers/{{vars.controllerId}}/devices/{{vars.deviceId}}', method='DELETE', equals={'ok': True}),
            step('/api/controllers/{{vars.controllerId}}', method='DELETE', equals={'ok': True}),
        ], writes=True, once=True, requiresCapability='modbusSimulator', requiresFixture='modbusHost'),
    ]
    payloads = resource_payloads()
    for name, body in payloads.items():
        path = '/api/resources/' + name
        steps = [upload(step)] if name in ('panoramas', 'documents') else []
        updated = dict(body)
        label = next((k for k in ['name', 'title', 'task', 'description', 'subject', 'reason', 'equipment', 'ownerName', 'guestName', 'visitorName', 'residentName'] if k in body), None)
        if label:
            updated[label] = 'BENCH updated {{unique}}'
        steps += [step(path, method='POST', expect=[201], body=body, required=['id'], capture={'createdId': 'id'}),
                  step(path + '/{{vars.createdId}}', required=['id']),
                  step(path + '/{{vars.createdId}}', method='PATCH', body=updated, required=['id']),
                  step(path + '/{{vars.createdId}}', method='PUT', body=body, required=['id'])]
        if name in ('maintenance-requests', 'work-orders'):
            steps += [step(path + '/{{vars.createdId}}', method='DELETE', expect=[403], required=['error'], contractOnly=True)]
        else:
            steps += [step(path + '/{{vars.createdId}}', method='DELETE', equals={'ok': True})]
        admin.append(journey('CRUD ' + name, steps, writes=True, once=True, requiresFixture='fixtureUnitId'))
    # The server deliberately forbids writes to its audit log; verify that contract.
    admin += [journey('Audit Log Write Protection', [
        step('/api/resources/access-logs', method='POST', body={}, expect=[405], required=['error'], contractOnly=True),
        step('/api/resources/access-logs/{{account.auditLogId}}', method='PATCH', body={}, expect=[405], required=['error'], contractOnly=True),
        step('/api/resources/access-logs/{{account.auditLogId}}', method='PUT', body={}, expect=[405], required=['error'], contractOnly=True),
    ], writes=True, once=True, requiresFixture='auditLogId')]
    # The seed creates a private expendable audit record for each admin VU.
    admin += [journey('Audit Log Deletion', [
        step('/api/resources/access-logs/{{account.auditLogId}}', method='DELETE', equals={'ok': True}),
    ], writes=True, once=True, requiresFixture='auditLogId')]
    for key in ['company-profile', 'condo-info', 'currency-tax', 'notification-settings', 'unit-status-colors']:
        admin.append(journey('Settings Save ' + key, [step('/api/settings/' + key, capture={'settings': '$'}), step('/api/settings/' + key, method='PUT', body='{{vars.settings}}')], writes=True, once=True, leaderOnly=True))


def upload(step):
    return step('/api/files', method='POST', expect=[201], required=['id'], capture={'fileId': 'id'},
                multipart={}, file={'field': 'file', 'name': 'benchmark.txt', 'mime': 'text/plain', 'content': 'Sky Haven benchmark fixture\n'})


def maintenance(step, journey):
    return [
        journey('Monthly Invoice Generation', [step('/api/billing/generate-invoices', method='POST', body={}, required=['created', 'skipped'])], writes=True, requiresCapability='monthlyBilling'),
        journey('Backup Download', [step('/api/backup', required=['app', 'data'])], requiresCapability='backupDownload'),
        journey('Backup Round Trip Restore', [step('/api/backup', required=['app', 'data'], capture={'snapshot': '$'}), step('/api/backup', method='POST', body='{{vars.snapshot}}', equals={'ok': True}, timeout=180)], writes=True, requiresCapability='backupRestore'),
    ]
