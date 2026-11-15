/** Create distinct benchmark identities in a disposable test database. Never run during a benchmark. */
import { loadEnvConfig } from '@next/env';
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, chmod } from 'node:fs/promises';
import path from 'node:path';

loadEnvConfig(process.cwd());
const db = new PrismaClient();
const args = process.argv.slice(2);
function value(flag: string, fallback: string) { const i = args.indexOf(flag); return i < 0 ? fallback : args[i + 1]; }
const count = Number(value('--users', '500'));
const output = path.resolve(value('--output', 'scripts/benchmark/accounts.local.json'));
const run = Date.now().toString(36) + randomBytes(3).toString('hex');
const prefix = `BENCH-${run}`;
const password = randomBytes(20).toString('base64url');
const created: Record<string, string[]> = {};
function track(type: string, id: string) { (created[type] ||= []).push(id); }

async function main() {
  if (!args.includes('--test-database')) throw new Error('Use --test-database only after pointing DATABASE_URL at a disposable test database.');
  if (!Number.isInteger(count) || count < 1 || count > 10000) throw new Error('--users must be 1..10000');
  const rounds = Number(value('--bcrypt-rounds', '10'));
  if (!Number.isInteger(rounds) || rounds < 4 || rounds > 15) throw new Error('--bcrypt-rounds must be 4..15');
  const weights: Record<string, number> = JSON.parse(value('--weights', '{"resident":80,"staff":16,"admin":4}'));
  for (const key of Object.keys(weights)) if (!['resident', 'staff', 'admin'].includes(key)) throw new Error('Unknown role weight');
  const roles = ['resident', 'staff', 'admin'];
  if (roles.some(k => !Number.isFinite(weights[k] ?? 0) || (weights[k] ?? 0) < 0) || Object.values(weights).reduce((s: number, n: any) => s + n, 0) <= 0) throw new Error('Invalid role weights');
  const sum = roles.reduce((s, k) => s + (weights[k] || 0), 0);
  const exact = roles.map(role => ({ role, raw: count * (weights[role] || 0) / sum }));
  const counts = Object.fromEntries(exact.map(r => [r.role, Math.floor(r.raw)]));
  exact.sort((a, b) => (b.raw % 1) - (a.raw % 1));
  for (let i = 0, missing = count - Object.values(counts).reduce((a, b) => a + b, 0); i < missing; i++) counts[exact[i].role]++;
  const permissions = ['maintenance', 'reports', 'staff'];
  // Reuse an appropriate active Admin role without modifying existing permissions.
  let role = await db.role.findFirst({ where: { name: { in: ['Super Admin', 'Admin'] }, status: 'Active' }, orderBy: { name: 'desc' } });
  if (!role) {
    role = await db.role.create({ data: { code: prefix + '-ROLE', name: 'Super Admin', permissions } });
    track('role', role.id);
  }
  if (!Array.isArray(role.permissions) || permissions.some(p => !(role!.permissions as string[]).includes(p))) throw new Error('Existing Admin role needs maintenance, reports and staff permissions for configured journeys. No existing role was changed.');
  const building = await db.building.create({ data: { code: prefix, name: `Benchmark ${run}` } }); track('building', building.id);
  const method = await db.paymentMethod.create({ data: { code: prefix, name: 'BENCH Bank transfer', type: 'Bank Transfer', account: 'BENCH ONLY' } }); track('paymentMethod', method.id);
  const encoded = await hash(password, rounds);
  const staffRole = await db.role.create({ data: { code: prefix + '-STAFFROLE', name: 'Benchmark Staff ' + run, permissions: ['maintenance'] } }); track('role', staffRole.id);
  const modbusHost = value('--modbus-host', '');
  const modbusPort = Number(value('--modbus-port', '1502'));
  if (!Number.isInteger(modbusPort) || modbusPort < 1 || modbusPort > 65535) throw new Error('Invalid --modbus-port');
  for (const key of ['service_inventory_items', 'service_inventory_requests']) {
    await db.setting.upsert({ where: { key }, create: { key, value: [] }, update: {} });
  }
  const accounts: any[] = [];
  let index = 0;
  try {
    for (const kind of roles) {
      for (let i = 0; i < counts[kind]; i++) {
        const code = `${prefix}-${kind}-${i}`.toUpperCase();
        const name = `Benchmark ${kind} ${i}`;
        if (kind === 'resident') {
          const unit = await db.unit.create({ data: { code, unitNumber: `B${i}`, buildingId: building.id, status: 'Occupied' } }); track('unit', unit.id);
          const phone = `099${Date.now()}${i.toString().padStart(5, '0')}`;
          const resident = await db.resident.create({ data: { code, name, phone, unitId: unit.id, appPassword: encoded } }); track('resident', resident.id);
          const invoice = await db.invoice.create({ data: { code, unitId: unit.id, residentId: resident.id, dueDate: new Date(Date.now() + 86400000 * 30), amount: 50000, note: 'BENCH fixture', items: { create: [{ description: 'Benchmark service', unitPrice: 50000, quantity: 1 }] } } }); track('invoice', invoice.id);
          const amenity = await db.amenity.create({ data: { code, title: `Meeting BENCH ${run} ${i}`, location: name } }); track('amenity', amenity.id);
          const demoInvoice = await db.invoice.create({ data: { code: code + '-DEMO', unitId: unit.id, residentId: resident.id, dueDate: new Date(Date.now() + 86400000 * 30), amount: 1000, items: { create: [{ description: 'BENCH demo checkout', unitPrice: 1000, quantity: 1 }] } } }); track('invoice', demoInvoice.id);
          let deviceId: string | undefined;
          if (modbusHost) {
            const controller = await db.modbusController.create({ data: { code, name, ip: modbusHost, port: modbusPort, unitId: 1, condoUnitId: unit.id } }); track('modbusController', controller.id);
            const device = await db.modbusDevice.create({ data: { code, name: 'BENCH relay', controllerId: controller.id, coilAddress: i + 1000 } }); track('modbusDevice', device.id);
            deviceId = device.id;
          }
          await db.maintenanceRequest.create({ data: { code, unitId: unit.id, category: 'Other', description: 'BENCH seeded request', categories: ['Other'] } }).then(r => track('maintenanceRequest', r.id));
          accounts.push({ role: kind, phone, password, id: resident.id, unitId: unit.id, invoiceId: invoice.id, buildingId: building.id,
            paymentMethodId: method.id, amenityId: amenity.id, demoInvoiceId: demoInvoice.id, deviceId, bookingDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10) });
        } else if (kind === 'staff') {
          const email = `benchmark.staff.${run}.${i}@example.invalid`;
          const webUser = await db.user.create({ data: { code: code + '-WEB', name, email, password: encoded, roleId: staffRole.id } }); track('user', webUser.id);
          const staff = await db.staff.create({ data: { code, name, email, userId: webUser.id, mobilePassword: encoded, department: 'Engineering' } }); track('staff', staff.id);
          const task = await db.workOrder.create({ data: { code, task: 'BENCH task', location: 'Benchmark building', staffId: staff.id, category: 'Other' } }); track('workOrder', task.id);
          const webTask = await db.workOrder.create({ data: { code: code + '-WEB', task: 'BENCH web task', location: 'Benchmark building', staffId: staff.id, category: 'Other' } }); track('workOrder', webTask.id);
          const pass = await db.visitorPass.create({ data: { code, visitorName: name + ' private guest', validFrom: new Date(), validTo: new Date(Date.now() + 86400000) } }); track('visitorPass', pass.id);
          accounts.push({ role: kind, code, email, password, id: staff.id, taskId: task.id, webTaskId: webTask.id, visitorPassId: pass.id, buildingId: building.id });
        } else {
          const email = `benchmark.${run}.${i}@example.invalid`;
          const user = await db.user.create({ data: { code, name, email, password: encoded, roleId: role.id } }); track('user', user.id);
          const ownBuilding = await db.building.create({ data: { code: code + '-FIX', name: name + ' private building' } }); track('building', ownBuilding.id);
          const ownUnit = await db.unit.create({ data: { code: code + '-FIX', unitNumber: code, buildingId: ownBuilding.id } }); track('unit', ownUnit.id);
          const ownResident = await db.resident.create({ data: { code: code + '-FIX', name: name + ' fixture resident', unitId: ownUnit.id } }); track('resident', ownResident.id);
          const ownStaff = await db.staff.create({ data: { code: code + '-FIX', name: name + ' fixture staff' } }); track('staff', ownStaff.id);
          const log = await db.accessLog.create({ data: { code: code + '-FIX', userName: name, action: 'BENCH expendable audit fixture' } }); track('accessLog', log.id);
          accounts.push({ role: kind, email, password, name, id: user.id, buildingId: ownBuilding.id,
            fixtureUnitId: ownUnit.id, fixtureResidentId: ownResident.id, fixtureStaffId: ownStaff.id,
            paymentMethodId: method.id, auditLogId: log.id, ...(modbusHost ? { modbusHost, modbusPort } : {}) });
        }
        if (++index % 50 === 0) console.log(`Created ${index}/${count} identities`);
      }
    }
  } finally {
    await mkdir(path.dirname(output), { recursive: true });
    const manifest = output.replace(/\.json$/, '') + '.seed-manifest.json';
    await writeFile(manifest, JSON.stringify({ prefix, buildingId: building.id, created }, null, 2), { mode: 0o600 });
    if (accounts.length) { await writeFile(output, JSON.stringify(accounts, null, 2), { mode: 0o600 }); await chmod(output, 0o600); }
  }
  console.log(`Created ${accounts.length} unique accounts: ${output}`);
  console.log('Credentials are only in the local file. Restore your test DB snapshot after benchmark runs.');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
