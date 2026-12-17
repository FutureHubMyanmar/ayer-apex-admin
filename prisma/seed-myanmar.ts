// Local demonstration data only. Run npm run db:seed:myanmar for a rollback-only rehearsal.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Prisma, PrismaClient } from "@prisma/client";
import { appDayjs } from "../src/lib/date-time";

const db = new PrismaClient();
type Tx = Prisma.TransactionClient;
const now = appDayjs();
const at = (days: number, hour = 10) => now.startOf("day").add(days, "day").hour(hour).toDate();
const ago = (hours: number) => now.subtract(hours, "hour").toDate();
const later = (date: Date, minutes: number) => new Date(date.valueOf() + minutes * 60000);
const range = (count = 20) => Array.from({ length: count }, (_, i) => i);
const code = (prefix: string, i: number) => prefix + "-" + String(i + 1).padStart(3, "0");
const id = () => randomUUID();
const phone = (i: number) => "0990000" + String(1000 + i);
const names = [
  "Thiri Htet", "Aung Min Khant", "Hnin Ei Phyu", "Kyaw Zin Oo", "Su Mon Aye",
  "Nay Lin Tun", "May Thet Htar", "Zaw Htet Naing", "Khin Myat Noe", "Hein Ko Ko",
  "Yu Wadi", "Min Thu Ya", "Phyu Sin Win", "Sai Htet Aung", "Ei Ei Mon",
  "Khant Si Thu", "Nan Hlaing Htet", "Thuta Lin", "Poe Ei San", "Myo Thant",
];
const people = [
  "Htet", "Thant", "Lin", "Thwin", "Aye", "Hlaing", "Win", "Naing", "Tun", "Min",
  "Myat", "Zin", "Kyaw", "Htun", "San", "Swe", "Lwin", "Soe", "Oo", "Wai",
];
const person = (i: number, offset: number) =>
  ["Moe", "Khin", "Aung", "Zaw", "May", "Nyein", "Khine", "Thet"][offset] + " " +
  people[i % 20] + " " + people[(i + offset + 3) % 20];

function localTarget() {
  const url = new URL(process.env.DATABASE_URL!);
  assert(["postgres:", "postgresql:"].includes(url.protocol));
  assert(["localhost", "127.0.0.1"].includes(url.hostname) && url.port === "5433" &&
    url.pathname === "/skyhavenamo" && (url.searchParams.get("schema") ?? "public") === "public",
    "This demonstration seed only supports the local skyhavenamo database on port 5433.");
  return url;
}

function backup(url: URL) {
  const directory = ".local";
  mkdirSync(directory, { recursive: true });
  const file = join(directory, "before-myanmar-" + now.format("YYYYMMDD-HHmmss-SSS") + ".dump");
  const bin = process.env.PG_BIN ?? (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
  const env = { ...process.env, PGPASSWORD: decodeURIComponent(url.password) };
  execFileSync(join(bin, "pg_dump"), ["--no-password", "-h", url.hostname, "-p", url.port, "-U",
    decodeURIComponent(url.username), "-d", "skyhavenamo", "-Fc", "-f", file], { env });
  const toc = execFileSync(join(bin, "pg_restore"), ["--list", file], { encoding: "utf8" });
  for (const table of ["User", "Building", "Resident", "Invoice", "MaintenanceRequest"]) {
    assert(toc.includes("TABLE DATA public " + table + " "), "Missing backup table: " + table);
  }
  console.log("Verified PostgreSQL archive:", file);
}

async function clean(tx: Tx) {
  // Keep authentication, master data, configuration, audit logs, imported photos and their requests.
  assert.equal(await tx.staff.count({ where: { userId: { not: null } } }), 0, "Staff login links require manual reconciliation.");
  assert.equal(await tx.aquaraHub.count(), 0, "Do not reset a database containing paired hubs.");
  assert.equal(await tx.visitorDoorCredential.count(), 0, "Door credentials must be reconciled before replacing passes.");
  assert.equal(await tx.panorama.count(), 0, "Existing 360 tours require manual reconciliation.");
  assert.equal(await tx.staffFcmToken.count(), 0, "Registered staff devices cannot be reset by this demo.");
  const imports = await tx.visitorImageImport.findMany({ select: { requestId: true } });
  const keep = imports.map(row => row.requestId);
  assert(keep.length <= 20, "More than 20 imported visitors. No imported data will be removed.");
  await tx.demoPaymentSession.deleteMany();
  await tx.attendance.deleteMany();
  await tx.shift.deleteMany();
  await tx.feedback.deleteMany();
  await tx.broadcast.deleteMany();
  await tx.notice.deleteMany();
  await tx.announcement.deleteMany();
  await tx.amenityBooking.deleteMany();
  await tx.amenity.deleteMany();
  await tx.delivery.deleteMany();
  await tx.visitorApproval.deleteMany();
  await tx.visitorPass.deleteMany();
  await tx.visitor.deleteMany();
  await tx.parkingFee.deleteMany();
  await tx.guestParking.deleteMany();
  await tx.vehicle.deleteMany();
  await tx.parkingSlot.deleteMany();
  await tx.complaint.deleteMany();
  await tx.preventiveTask.deleteMany();
  await tx.workOrder.updateMany({ where: { followUpOfId: { not: null }, OR: [{ requestId: null }, { requestId: { notIn: keep } }] }, data: { followUpOfId: null } });
  await tx.workOrder.deleteMany({ where: { OR: [{ requestId: null }, { requestId: { notIn: keep } }] } });
  await tx.maintenanceRequest.deleteMany({ where: { id: { notIn: keep } } });
  await tx.vipIdentity.deleteMany({ where: { active: false, identifier: { startsWith: "MM-DEMO-GUEST-" }, requests: { none: {} } } });
  await tx.technician.deleteMany();
  await tx.staff.deleteMany();
  await tx.refund.deleteMany();
  await tx.lateFee.deleteMany();
  await tx.payment.deleteMany();
  await tx.invoiceItem.deleteMany();
  await tx.invoice.deleteMany();
  await tx.utilityBill.deleteMany();
  await tx.maintenanceFee.deleteMany();
  await tx.expense.deleteMany();
  await tx.financialReport.deleteMany();
  await tx.evChargingBill.deleteMany();
  await tx.document.deleteMany();
  await tx.storedFile.deleteMany({ where: { name: { startsWith: "MM-DEMO-" }, mimeType: "text/plain" } });
  await tx.moveRequest.deleteMany();
  await tx.familyMember.deleteMany();
  await tx.resident.deleteMany();
  await tx.unit.deleteMany();
  await tx.floor.deleteMany();
  await tx.building.deleteMany();
  await tx.facility.deleteMany();
  return keep.length;
}

const services = [
  ["Electricity", "kWh", 380], ["Water", "m³", 1500], ["Internet", "month", 45000], ["Entertainment", "month", 15000],
] as const;

async function setup(tx: Tx) {
  const currency = await tx.setting.findUnique({ where: { key: "currency-tax" } });
  const value = { ...(currency?.value as Prisma.JsonObject), currencyCode: "MMK", currencySymbol: "MMK", symbolPosition: "after" };
  await tx.setting.upsert({ where: { key: "currency-tax" }, create: { key: "currency-tax", value }, update: { value } });
  const types = [];
  for (const [name, unit, rate] of services) {
    types.push(await tx.utilityBillType.upsert({ where: { name },
      create: { name, unit, rate, code: "MM-" + name.toUpperCase() }, update: { unit, rate } }));
  }
  const methods = await tx.paymentMethod.findMany({ where: { name: { in: ["KBZPay", "AYA Pay", "Cash", "KBZ Bank", "AYA Bank"] } }, orderBy: { name: "asc" } });
  assert(methods.length, "Run the reference-only seeder first.");
  return { types, methods };
}


// Two low-density towers with a full-floor apartment on each residential level.
async function property(tx: Tx) {
  const unitTypes = await tx.unitType.findMany();
  const residentTypes = await tx.residentType.findMany();
  const towers = ["Padauk", "Thazin"].map((name, i) => ({
    id: id(), code: code("BLD", i), name: name + " Tower", manager: person(i, 0),
    address: "Block " + (i ? "B" : "A") + ", 18 Inya View Lane, Yankin Township, Yangon",
    constructionYear: 2021 + i, createdAt: at(-1100 + i * 90), layoutRows: 1, layoutCols: 1,
  }));
  await tx.building.createMany({ data: towers });
  const floors = range().map(i => ({
    id: id(), code: code("FL", i), buildingId: towers[i % 2].id, level: Math.floor(i / 2) + 1,
    name: "Floor " + (Math.floor(i / 2) + 1), createdAt: at(-1000),
  }));
  await tx.floor.createMany({ data: floors });
  const units = floors.map((floor, i) => {
    const bedrooms = i >= 18 ? 4 : i % 3 === 0 ? 3 : 2;
    const type = unitTypes.find(t => t.name === (bedrooms === 4 ? "Penthouse" : bedrooms + " Bedroom"));
    assert(type, "Missing residential unit type");
    return {
      id: id(), code: code("UNT", i), unitNumber: (i % 2 ? "B-" : "A-") + floor.level + "01",
      buildingId: floor.buildingId, floorId: floor.id, unitTypeId: type.id, bedrooms,
      bathrooms: bedrooms === 2 ? 2 : 3, size: type.size, monthlyFee: bedrooms * 55000,
      status: i < 16 ? "Occupied" : ["Available", "Maintenance", "Reserved", "Available"][i - 16],
      createdAt: at(-980),
    };
  });
  await tx.unit.createMany({ data: units });
  const residents = names.map((name, i) => {
    const type = residentTypes.find(t => t.name === (i < 12 ? "Owner" : "Tenant"));
    assert(type);
    return {
      id: id(), code: code("RES", i), name, unitId: units[i % 16].id, residentTypeId: type.id,
      phone: phone(i), email: "resident" + (i + 1) + "@example.invalid",
      moveInDate: at(-880 + 19 * i), createdAt: at(-885 + 19 * i),
    };
  });
  await tx.resident.createMany({ data: residents });
  await tx.familyMember.createMany({ data: residents.map((r, i) => ({
    code: code("FAM", i), name: person(i, 1), residentId: r.id,
    relation: ["Spouse", "Father", "Mother", "Daughter"][i % 4], age: [36, 66, 62, 11][i % 4] + i % 3,
    phone: i % 4 === 3 ? null : phone(20 + i), createdAt: r.moveInDate,
  })) });
  await tx.moveRequest.createMany({ data: residents.map((r, i) => ({
    code: code("MV", i), residentName: r.name, phone: r.phone, unitId: r.unitId, type: "Move In",
    date: r.moveInDate, createdAt: r.createdAt, status: "Completed", remark: "Service lift reserved and keys handed over.",
  })) });
  return { units, residents };
}
type Homes = Awaited<ReturnType<typeof property>>;

const facilities = [
  ["GYM", "Fitness Studio", "Podium Level 2", 24], ["GYM", "Yoga Gym", "Padauk Level 1", 12],
  ["GYM", "Cardio Gym", "Thazin Level 1", 15], ["GYM", "Fitness Terrace", "Clubhouse Roof", 10],
  ["POOL", "Garden Swimming Pool", "Garden Deck", 30], ["POOL", "Children's Pool", "Garden Deck", 10],
  ["POOL", "Lap Pool", "Podium Level 3", 12], ["POOL", "Hydrotherapy Pool", "Wellness Centre", 6],
  ["MEETING", "Inya Meeting Room", "Clubhouse Level 1", 12], ["MEETING", "Boardroom", "Management Office", 16],
  ["MEETING", "Library Meeting Room", "Thazin Lobby", 6], ["MEETING", "Conference Room", "Padauk Lobby", 10],
  ["EVENT", "Community Event Hall", "Clubhouse Ground Floor", 80], ["EVENT", "Garden Event Lawn", "East Garden", 45],
  ["EVENT", "Function Room", "Podium Level 2", 30], ["EVENT", "Rooftop Event Terrace", "Thazin Roof", 35],
  ["BBQ", "Garden BBQ Pavilion", "West Garden", 12], ["BBQ", "Family BBQ Deck", "Podium Level 3", 10],
  ["BBQ", "Sunset BBQ Terrace", "Padauk Roof", 16], ["BBQ", "Courtyard BBQ Area", "South Courtyard", 8],
] as const;

async function amenities(tx: Tx, { residents }: Homes) {
  const spaces = facilities.map(([kind, name, location, capacity], i) => ({
    code: code("FAC", i), name, location, capacity, openingTime: i < 8 ? "06:00" : "08:00",
    closeTime: i < 8 ? "21:00" : "22:00", createdAt: at(-930),
    remark: kind === "POOL" ? "Children must be accompanied by an adult." : "Reserve through the resident app and leave the space clean.",
  }));
  await tx.facility.createMany({ data: spaces });
  await tx.amenity.createMany({ data: spaces.map((s, i) => ({
    code: code("AM", i), title: s.name, location: s.location, description: s.remark, capacity: s.capacity,
    type: /Garden|Roof|Deck|Courtyard/.test(s.location) ? "Outdoor" : "Indoor",
    schedule: s.openingTime + " - " + s.closeTime, rules: [s.remark], createdAt: s.createdAt,
    icon: ["barbell", "pool", "users", "building", "grill"][Math.floor(i / 4)],
  })) });
  for (const [j, kind] of (["GYM", "POOL", "MEETING", "EVENT", "BBQ"] as const).entries()) {
    await tx.amenityBooking.createMany({ data: range().map(i => {
      const room = spaces[j * 4 + i % 4], r = residents[(i + 3 * j) % 20];
      const startAt = at(i - 12, [7, 9, 11, 14, 17][j]);
      return { code: code(["GB", "PB", "MR", "EH", "BQ"][j], i), kind, room: room.name,
        residentId: r.id, unitId: r.unitId, startAt, endAt: later(startAt, j < 3 ? 60 : 120),
        guests: Math.min(room.capacity - 1, [0, 2, 4, 18, 6][j]), trainer: j === 0 && i % 3 === 0,
        status: i < 12 ? (i === 4 ? "Cancelled" : "Completed") : i < 16 ? "Approved" : "Pending",
        createdAt: at(Math.min(-1, i - 17)), note: ["Morning workout", "Family swim", "Project discussion", "Family gathering", "Evening barbecue"][j] };
    }) });
  }
}


const contracts = [
  ["Utilities", "Yangon Electricity Supply", "Common-area electricity"],
  ["Maintenance", "Mingalar Lift Services", "Lift inspection and servicing"],
  ["Cleaning", "Thazin Cleaning Services", "Lobby and corridor cleaning"],
  ["Security", "Shwe Gate Services", "Night shift coverage"],
  ["Maintenance", "Inya Water Solutions", "Tank cleaning and pump service"],
] as const;
async function billing(tx: Tx, { units, residents }: Homes, { types, methods }: Awaited<ReturnType<typeof setup>>) {
  const month = now.startOf("month");
  const periods = range().map(i => {
    const issue = month.subtract(i < 16 ? 12 - Math.floor(i * 12 / 16) : 0, "month");
    const resident = residents[i < 16 ? i : i - 12];
    const unit = units[i < 16 ? i : i - 12];
    const issueDate = issue.toDate(), dueDate = issue.add(i >= 16 ? 24 : 14, "day").toDate();
    return { i, unit, resident, issueDate, dueDate, month: issue.format("YYYY-MM"),
      status: i < 12 ? "Paid" : "Unpaid", unitId: unit.id, createdAt: issueDate };
  });
  const fees = periods.map(({ i, unitId, unit, status, month, dueDate, createdAt }) => ({
    id: id(), code: code("MF-" + month.slice(0, 4), i), unitId, status, month, dueDate, createdAt, amount: unit.monthlyFee,
  }));
  await tx.maintenanceFee.createMany({ data: fees });
  const bills = periods.flatMap(({ i, unitId, status, month, dueDate, createdAt }) => types.map((type, j) => {
    const reading = j === 0 ? 145 + (i * 37) % 350 : j === 1 ? 9 + i % 14 : 1;
    return { id: id(), code: code(["UTL-E", "UTL-W", "NET", "ENT"][j], i), typeId: type.id, unitId,
      reading, amount: reading * Number(type.rate), status, month, dueDate, createdAt };
  }));
  await tx.utilityBill.createMany({ data: bills });
  // A few standalone charges exercise the direct payment pages without billing twice.
  const direct = [fees[0], bills[4], bills[10], bills[15]];
  const lines = (i: number) => [fees[i], ...bills.slice(i * 4, i * 4 + 4)]
    .map((charge, j) => ({ charge, j })).filter(({ charge }) => !direct.includes(charge));
  const invoices = periods.map(({ i, unitId, resident, issueDate, dueDate, month, status }) => ({
    id: id(), code: code("INV-" + month.slice(0, 4), i), unitId, residentId: resident.id,
    issueDate, dueDate, status, note: "Condo services for " + month, createdAt: issueDate,
    amount: lines(i).reduce((sum, { charge }) => sum + charge.amount, 0),
  }));
  await tx.invoice.createMany({ data: invoices });
  await tx.invoiceItem.createMany({ data: invoices.flatMap((inv, i) =>
    lines(i).map(({ charge, j }) => ({
      invoiceId: inv.id, sourceKey: (j ? "utilityBill:" : "maintenanceFee:") + charge.id,
      description: (j ? types[j - 1].name : "Maintenance Fee") + " · " + charge.month + " · " + charge.code,
      quantity: 1, unitPrice: charge.amount,
    }))) });
  // Ten past-due accounts have an initial and a second reminder charge.
  const lateFees = invoices.slice(0, 10).flatMap((inv, i) => [3, 10].map((daysLate, j) => ({
    code: code("LF", i * 2 + j), invoiceId: inv.id, daysLate,
    amount: j ? 10000 : 5000, status: i % 3 === 0 ? "Waived" : "Paid", createdAt: later(inv.dueDate, daysLate * 1440),
  })));
  await tx.lateFee.createMany({ data: lateFees });
  const payments: Prisma.PaymentCreateManyInput[] = invoices.slice(0, 16).map((inv, i) => {
    const date = new Date(Math.min(ago(1).valueOf(), later(inv.issueDate, (i < 10 ? 26 : 6 + i % 6) * 1440).valueOf()));
    return { code: code("PAY-" + appDayjs(date).year(), i), invoiceId: inv.id, residentId: inv.residentId,
      paymentMethodId: methods[i % methods.length].id, date, createdAt: date, reference: code("MM-DEMO-TXN", i),
      amount: i === 12 || i === 13 ? Math.floor(inv.amount / 2) : inv.amount,
      status: i < 14 ? "Completed" : i === 14 ? "Pending" : "Failed" };
  });
  direct.forEach((charge, i) => {
    const date = later(charge.createdAt, 1440);
    payments.push({ code: code("PAY-" + appDayjs(date).year(), 16 + i), residentId: invoices[i].residentId,
      ...(i === 0 ? { maintenanceFeeId: charge.id } : { utilityBillId: charge.id }),
      amount: charge.amount, date, createdAt: date, status: "Completed", paymentMethodId: methods[i % methods.length].id,
      reference: code("MM-DIRECT", i) });
  });
  await tx.payment.createMany({ data: payments });
  const refunds = residents.map((r, i) => ({
    code: code("REF", i), residentId: r.id, unitId: r.unitId, amount: [30000, 50000, 100000, 25000][i % 4],
    reason: ["Moving lift deposit returned after inspection", "Renovation deposit released", "Event hall deposit returned", "Visitor parking deposit returned"][i % 4],
    date: at(-240 + i * 12), createdAt: at(-240 + i * 12), status: i < 15 ? "Completed" : i < 18 ? "Approved" : "Pending",
  }));
  await tx.refund.createMany({ data: refunds });
  const expenses = range().map(i => {
    const [category, vendor, description] = contracts[i % 5];
    const date = at(-345 + i * 18);
    return { code: code("EXP", i), category, vendor, description, date, createdAt: date,
      amount: 85000 + (i * 17500) % 180000, status: i < 18 ? "Paid" : "Pending" };
  });
  await tx.expense.createMany({ data: expenses });
  // Twelve monthly, four quarterly and four shorter collection reports.
  await tx.financialReport.createMany({ data: range().map(i => {
    const start = i < 12 ? month.subtract(11 - i, "month") : i < 16 ? month.subtract((16 - i) * 3, "month") : now.startOf("day").subtract((20 - i) * 7, "day");
    const end = i < 12 ? start.endOf("month") : i < 16 ? start.add(3, "month").subtract(1, "millisecond") : start.add(7, "day").subtract(1, "millisecond");
    const periodStart = start.toDate(), periodEnd = new Date(Math.min(now.valueOf(), end.valueOf()));
    const within = (v: Date) => v >= periodStart && v <= periodEnd;
    const total = (rows: { amount: number }[]) => rows.reduce((sum, r) => sum + r.amount, 0);
    const invoiced = total(invoices.filter(r => within(r.issueDate)));
    const collected = payments.filter(r => r.date && within(new Date(r.date)) && r.status === "Completed")
      .reduce((sum, r) => sum + Number(r.amount), 0);
    const out = total(expenses.filter(r => within(r.date)));
    const refunded = total(refunds.filter(r => within(r.date) && r.status === "Completed"));
    const type = i < 12 ? "Monthly" : i < 16 ? "Quarterly" : "Weekly";
    return { code: code("REP", i), type, name: type + " statement · " + start.format("DD MMM YYYY"), periodStart, periodEnd,
      date: periodEnd, createdAt: periodEnd, status: i === 11 ? "Draft" : "Published", generatedBy: "Management Office",
      summary: { invoiced, collected, expenses: out, refunds: refunded, net: collected - out - refunded } };
  }) });
}


const jobs = [
  ["Plumbing", "The kitchen sink trap drips after use.", "Replace the sink trap seal and test drainage.", "Water booster pump", "Inspect joints for leaks"],
  ["Electrical", "The corridor light outside the unit flickers.", "Inspect and replace the corridor light fitting.", "Standby generator", "Review run hours and service log"],
  ["HVAC", "The bedroom air conditioner is dripping.", "Clear the condensate line and inspect the filter.", "Lobby air conditioner", "Clean filters and inspect condensate drain"],
  ["Cleaning", "The service lift lobby needs cleaning after a move.", "Clean the lift lobby and remove packing materials.", "Refuse room", "Wash bins and check floor drains"],
] as const;

async function service(tx: Tx, homes: Homes, imports: number) {
  const staffTypes = await tx.staffType.findMany();
  const staff = range().map(i => {
    const position = i < 2 ? "Manager" : i < 4 ? "Front Desk" : i < 8 ? "Security Guard" : i < 12 ? "Cleaning Staff" : "Technician";
    const department = i < 2 ? "Management" : i < 4 ? "Customer Service" : i < 8 ? "Security" : i < 12 ? "Housekeeping" : "Maintenance";
    const staffTypeId = staffTypes.find(type => type.name === position)?.id;
    assert(staffTypeId);
    return { id: id(), code: code("EMP", i), name: person(i, 0), position, department, staffTypeId, joinDate: at(-990 + i * 12),
      phone: phone(50 + i), email: "staff" + (i + 1) + "@example.invalid", createdAt: at(-990 + i * 12) };
  });
  await tx.staff.createMany({ data: staff });
  await tx.shift.createMany({ data: staff.map((s, i) => ({
    code: code("SH", i), staffId: s.id, date: at(1, 0), startTime: i % 2 ? "07:00" : "11:00", endTime: i % 2 ? "15:00" : "19:00", createdAt: at(-3),
  })) });
  await tx.attendance.createMany({ data: staff.map((s, i) => ({
    code: code("AT", i), staffId: s.id, date: at(-1, 0), checkIn: i % 2 ? "06:55" : "10:56", checkOut: i % 2 ? "15:05" : "19:04",
    createdAt: at(-1, i % 2 ? 7 : 11),
  })) });
  const techs = range().map(i => ({ id: id(), code: code("TECH", i), name: person(i, 2), specialty: jobs[i % 4][0],
    phone: phone(80 + i), status: i >= 12 && i < 16 ? "On Job" : "Available", createdAt: at(-660 + i) }));
  await tx.technician.createMany({ data: techs });
  const requests = range().map(i => {
    const date = at(-100 + 5 * i);
    const category = jobs[i % 4][0];
    const agent = staff[i % 4 === 3 ? 8 + i % 3 : 12 + i % 8];
    return { id: id(), code: code("REQ", i + 100), category, categories: [category], unitId: homes.residents[i].unitId,
      description: jobs[i % 4][1], date, createdAt: date, priority: ["Medium", "High", "Medium", "Low"][i % 4],
      status: i < 12 ? "Completed" : i < 16 ? "In Progress" : "Pending", approvedAt: i < 18 ? later(date, 25) : null,
      technicianId: i < 18 ? techs[i].id : null, staffId: i < 18 ? agent.id : null, cost: i < 12 ? 15000 + i * 2000 : null };
  });
  await tx.maintenanceRequest.createMany({ data: requests });
  const orders = range().map(i => {
    const n = i < 18 ? i : i - 6, r = requests[n], agent = staff.find(s => s.id === r.staffId)!;
    return { id: id(), code: code("WO", i + 100), requestId: r.id, category: r.category, priority: r.priority,
      task: i < 18 ? jobs[n % 4][2] : "Verify the repair with the resident and record the result.",
      location: homes.units.find(u => u.id === r.unitId)!.unitNumber, department: agent.department, staffId: agent.id,
      technicianId: r.technicianId, date: later(r.date, 40), createdAt: later(r.date, 40), status: i < 18 ? r.status : "Pending", cost: r.cost };
  });
  await tx.workOrder.createMany({ data: orders });
  await tx.workOrderAssignee.createMany({ data: orders.map(o => ({ workOrderId: o.id, staffId: o.staffId })) });
  await tx.notification.createMany({ data: orders.map((o, i) => ({
    code: code("MM-NOT", i), requestId: o.requestId, staffId: o.staffId, title: o.category + " task assigned",
    message: o.location + ": " + o.task, createdAt: o.date, readAt: i < 12 ? later(o.date, 12) : null,
  })) });
  await tx.preventiveTask.createMany({ data: techs.map((tech, i) => {
    const task = jobs[i % 4], location = ["Padauk Tower", "Thazin Tower", "Clubhouse", "Podium", "Car Park"][Math.floor(i / 4)];
    const nextDue = at(i * 2 - 5);
    return { code: code("PREV", i), equipment: task[3], location, frequency: "Monthly",
      assignedTo: tech.name, lastService: appDayjs(nextDue).subtract(1, "month").toDate(), nextDue,
      status: i < 3 ? "Overdue" : "Scheduled", notes: "Coordinate access with the " + location + " supervisor.",
      checklist: [task[4], "Record observations in the service register", "Report defects to the duty manager"], createdAt: at(-260) };
  }) });
  const concerns = [
    ["Lift waiting time", "The lift queue is long during the morning commute.", "The second lift is now scheduled for the morning peak."],
    ["Waste collection", "The recycling bins were full on Sunday.", "A Sunday afternoon collection has been added."],
    ["Parking markings", "The bay number is difficult to read.", "The parking team has repainted the bay markings."],
    ["Noise after hours", "Renovation noise continued after office hours.", "The contractor has been reminded of the permitted hours."],
    ["Pool changing room", "A bench in the changing area is loose.", "The bench has been repaired and checked."],
  ];
  await tx.complaint.createMany({ data: homes.residents.map((r, i) => {
    const [subject, description, reply] = concerns[i % 5], date = at(-80 + i * 4);
    return { code: code("CMP", i), residentId: r.id, unitId: r.unitId, subject, description, date, createdAt: date,
      status: i < 9 ? "Resolved" : i < 12 ? "Closed" : i < 16 ? "In Progress" : "Pending",
      response: i < 12 ? reply : i < 16 ? "The duty manager is reviewing this with the site team." : null, respondedAt: i < 16 ? later(date, 180) : null };
  }) });
  // Existing camera imports stay intact. Demo VIP visits are historical, with no active biometric or plate credentials.
  for (let i = imports; i < 20; i++) {
    const r = homes.residents[i], date = at(-45 + i * 2);
    const identity = await tx.vipIdentity.create({ data: { identifier: code("MM-DEMO-GUEST", i), active: false,
      displayName: person(i, 5), code: code("MM-GUEST", i), type: i % 2 ? "FACE" : "ALPR" } });
    const request = await tx.maintenanceRequest.create({ data: {
      vipIdentityId: identity.id,
      code: code("REQ", i + 200), unitId: r.unitId, category: "VIP-Visitor", date, createdAt: date, approvedAt: later(date, 5),
      status: "Completed", priority: "High", description: person(i, 5) + " attended a scheduled meeting with " + r.name + ".",
    } });
    await tx.workOrder.create({ data: { code: code("WO", i + 200), requestId: request.id, category: "VIP-Visitor",
      task: "Welcome the scheduled guest and notify the host.", department: "Security", staffId: staff[4 + i % 4].id,
      location: i % 2 ? "Thazin Lobby" : "Padauk Lobby", status: "Completed", priority: "High", date: later(date, 6), createdAt: later(date, 6) } });
  }
}


async function arrivals(tx: Tx, { residents }: Homes) {
  const models = ["BYD Atto 3", "MG ZS EV", "BYD Dolphin", "Neta V", "GAC Aion Y"];
  const plate = (i: number) => "YGN " + (1 + i % 8) + "K-" + (3400 + i * 37);
  const slots = residents.map((r, i) => ({
    id: id(), code: code("P", i), zone: i % 2 ? "Basement B" : "Basement A", unitId: r.unitId,
    monthlyFee: 45000, status: "Occupied", createdAt: at(-905),
  }));
  await tx.parkingSlot.createMany({ data: slots });
  const vehicles = residents.map((r, i) => ({
    id: id(), code: code("VR", i), unitId: r.unitId, slotId: slots[i].id, plateNumber: plate(i),
    model: models[i % 5], ownerName: r.name, role: "Resident", createdAt: r.moveInDate,
  }));
  await tx.vehicle.createMany({ data: vehicles });
  await tx.parkingFee.createMany({ data: vehicles.map((v, i) => ({
    code: code("FEE", i), slotId: v.slotId, vehicleId: v.id, amount: 45000, date: at(-18), createdAt: at(-18),
    status: i < 15 ? "Paid" : "Unpaid",
  })) });
  await tx.evChargingBill.createMany({ data: vehicles.map((v, i) => {
    const startTime = ago(160 - 8 * i), energy = 12 + 1.25 * i;
    return { chargingNo: code("EV", i), vehicleNo: v.plateNumber, resident: true, chargerNo: code("AC", i % 4),
      startTime, endTime: later(startTime, Math.round(energy / 7 * 60)), energy, amount: energy * 800,
      paymentMethod: i % 2 ? "KBZPay" : "AYA Pay", status: "Completed", createdAt: startTime };
  }) });
  const visits = residents.map((r, i) => {
    const checkIn = i < 16 ? at(-32 + i * 2, 14) : ago(20 - i);
    const checkOut = i < 16 ? later(checkIn, 60 + i * 5) : null;
    return { code: code("V", i), name: person(i, 3), phone: phone(130 + i), unitId: r.unitId,
      purpose: ["Family visit", "Business meeting", "Private tutoring", "Furniture measurement"][i % 4],
      checkIn, expectedOut: later(checkIn, 300), checkOut, createdAt: checkIn, status: checkOut ? "Checked Out" : "Checked In" };
  });
  await tx.visitor.createMany({ data: visits });
  await tx.guestParking.createMany({ data: visits.map((v, i) => ({
    code: code("GP", i), hostUnitId: v.unitId, guestName: v.name, plateNumber: plate(i + 20), slot: code("G", i % 5),
    arrival: later(v.checkIn, -5), departure: v.checkOut && later(v.checkOut, 5), createdAt: later(v.checkIn, -5),
    status: v.checkOut ? "Departed" : "Active",
  })) });
  await tx.visitorPass.createMany({ data: visits.map((v, i) => ({
    code: code("VP", i), visitorName: v.name, phone: v.phone, hostUnitId: v.unitId, invitedByResidentId: residents[i].id,
    vehicleNo: plate(i + 20), purpose: v.purpose, validFrom: later(v.checkIn, -30), validTo: v.expectedOut,
    status: v.checkOut ? "Expired" : "Active", createdAt: later(v.checkIn, -1440),
  })) });
  await tx.visitorApproval.createMany({ data: visits.map((v, i) => {
    const pending = i >= 16, requestedAt = pending ? ago(1) : later(v.checkIn, -10);
    return { code: code("SA", i), visitorName: pending ? person(i, 4) : v.name, hostUnitId: v.unitId,
      gate: i % 2 ? "Main Gate" : "East Gate", securityOfficer: person(4 + i % 4, 0), purpose: v.purpose,
      status: pending ? "Pending" : "Approved", requestedAt, createdAt: requestedAt };
  }) });
  await tx.delivery.createMany({ data: residents.map((r, i) => {
    const arrival = i < 16 ? at(-20 + i, 11) : ago(20 - i);
    return { code: code("DL", i), unitId: r.unitId, recipientName: r.name, driverName: person(i, 6), phone: phone(170 + i),
      company: ["Royal Express", "GrabFood", "Marathon Myanmar", "Local Courier"][i % 4],
      item: ["Parcel", "Lunch order", "Documents", "Groceries"][i % 4], arrival, createdAt: arrival,
      departure: i < 16 ? later(arrival, 15) : null, status: i < 14 ? "Delivered" : i < 16 ? "Returned" : "Arrived" };
  }) });
}

const topics = [
  ["Water tank cleaning", "Store enough water for the two-hour cleaning window."],
  ["Lift inspection", "Use the second lift while the first lift is inspected."],
  ["Thingyan office hours", "The front desk will remain staffed during the holiday."],
  ["Generator service", "A short power transfer is scheduled during the afternoon."],
  ["Recycling collection", "Separate paper and bottles before taking them downstairs."],
  ["Monsoon preparation", "Clear balcony drains before the next heavy rain."],
  ["Pool maintenance", "The pool deck will reopen after the water quality check."],
  ["Parking renewal", "Bring your vehicle registration to the management office."],
  ["Community meeting", "Residents may submit agenda items at reception."],
  ["Quiet hours", "Keep noise low between 10 pm and 7 am."],
  ["Pest control", "Keep pets indoors during the garden treatment."],
  ["Service lift bookings", "Reserve a time slot before moving large furniture."],
  ["Mailbox labels", "Confirm your preferred mailbox name with the front desk."],
  ["Internet maintenance", "The provider will inspect the fibre connection in each lobby."],
  ["Yoga class", "Book a place in the weekend beginner class through the app."],
  ["Garden care", "Use the east path while the lawn is being replanted."],
  ["Charging etiquette", "Move your vehicle when the charging session ends."],
  ["Festival donations", "Leave sealed donations at the clubhouse reception."],
  ["Visitor registration", "Register expected guests before their arrival."],
  ["Monthly billing", "Review your invoice in the resident app before the due date."],
];
async function communication(tx: Tx, { residents }: Homes) {
  const docs = await tx.documentType.findUniqueOrThrow({ where: { name: "Rules & Regulations" } });
  for (const [i, [title, content]] of topics.entries()) {
    const date = at(-200 + i * 10);
    const common = { title, date, createdAt: date };
    await tx.announcement.create({ data: { ...common, code: code("ANN", i), content, priority: i % 4 ? "Medium" : "High" } });
    await tx.notice.create({ data: { ...common, code: code("NT", i), content, expiresAt: later(date, 45 * 1440) } });
    await tx.broadcast.create({ data: { code: code("BC", i), title, message: content, status: "Draft", createdAt: date } });
    const resident = residents[i];
    await tx.feedback.create({ data: { code: code("FB", i), subject: title, residentId: resident.id, unitId: resident.unitId,
      message: "Could you share the next update about " + title.toLowerCase() + " in the resident app as well?",
      date: later(date, 1440), createdAt: later(date, 1440), status: i < 12 ? "Resolved" : "Pending" } });
    const data = Buffer.from("Sky Haven Condominium — Yangon\n" + title + "\n" + appDayjs(date).format("DD MMM YYYY") +
      "\n\n" + content + "\n\nFor assistance contact the management office, Padauk Tower lobby.\n");
    const file = await tx.storedFile.create({ data: { name: code("MM-DEMO", i) + ".txt", mimeType: "text/plain", size: data.length, data, createdAt: date } });
    await tx.document.create({ data: { code: code("DOC", i), name: title, documentTypeId: docs.id, fileId: file.id,
      remark: content, date, createdAt: date } });
  }
}


// Keep counter values monotonic, including prefixes shared with reference records.
async function syncCounters(tx: Tx) {
  const maxima = new Map<string, number>();
  for (const model of Prisma.dmmf.datamodel.models.filter(m => m.fields.some(f => f.name === "code"))) {
    const key = model.name[0].toLowerCase() + model.name.slice(1);
    const repo = tx[key as keyof Tx] as unknown as {
      findMany(args: { select: { code: true } }): Promise<{ code: string }[]>;
    };
    for (const { code } of await repo.findMany({ select: { code: true } })) {
      const match = code.match(/^(.+)-(\d+)$/);
      if (!match) continue;
      const prefix = match[1] === "VIP" ? "REQ" : match[1];
      maxima.set(prefix, Math.max(maxima.get(prefix) ?? 0, Number(match[2])));
    }
  }
  for (const [key, value] of Array.from(maxima)) {
    const old = await tx.counter.findUnique({ where: { key } });
    if (!old || old.value < value) await tx.counter.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
}

async function verify(tx: Tx) {
  const counts: Record<string, number> = {};
  const expected = {
    building: 2, floor: 20, unit: 20, facility: 20, resident: 20, familyMember: 20, moveRequest: 20,
    invoice: 20, maintenanceFee: 20, utilityBill: 80, invoiceItem: 96, lateFee: 20, payment: 20, refund: 20,
    expense: 20, financialReport: 20, evChargingBill: 20, technician: 20, maintenanceRequest: 40, vipVisitor: 20,
    preventiveTask: 20, complaint: 20, parkingSlot: 20, vehicle: 20, guestParking: 20, parkingFee: 20,
    visitor: 20, visitorPass: 20, delivery: 20, visitorApproval: 20, amenity: 20, amenityBooking: 100,
    announcement: 20, notice: 20, broadcast: 20, feedback: 20, staff: 20, attendance: 20, shift: 20, document: 20,
  };
  for (const [key, count] of Object.entries(expected)) {
    const repo = tx[key as keyof typeof expected] as unknown as { count(): Promise<number> };
    counts[key] = await repo.count();
    assert.equal(counts[key], count, key + " count");
  }
  counts.workOrder = await tx.workOrder.count();
  assert.equal(await tx.workOrder.count({ where: { request: { category: { not: "VIP-Visitor" } } } }), 20);
  assert.equal(await tx.workOrderAssignee.count({ where: { workOrder: { request: { category: { not: "VIP-Visitor" } } } } }), 20);
  for (const [name] of services) assert.equal(await tx.utilityBill.count({ where: { type: { name } } }), 20);
  for (const kind of ["POOL", "MEETING", "BBQ", "GYM", "EVENT"]) assert.equal(await tx.amenityBooking.count({ where: { kind } }), 20);
  const rooms = new Set((await tx.facility.findMany()).map(f => f.name));
  for (const b of await tx.amenityBooking.findMany({ include: { resident: true } })) {
    assert(b.room && rooms.has(b.room) && b.resident?.unitId === b.unitId && b.endAt && b.startAt < b.endAt);
  }
  for (const u of await tx.unit.findMany({ include: { floor: true, residents: true } })) {
    assert.equal(u.floor?.buildingId, u.buildingId);
    assert.equal(u.status === "Occupied", u.residents.some(r => r.status === "Active"));
  }
  for (const v of await tx.visitorPass.findMany({ include: { invitedByResident: true } })) {
    assert(v.hostUnitId && v.invitedByResident?.unitId === v.hostUnitId && v.validFrom < v.validTo);
  }
  const charges = new Map<string, { unitId: string | null; amount: Prisma.Decimal; status: string }>([
    ...(await tx.maintenanceFee.findMany()).map(b => ["maintenanceFee:" + b.id, b] as const),
    ...(await tx.utilityBill.findMany()).map(b => ["utilityBill:" + b.id, b] as const),
  ]);
  for (const inv of await tx.invoice.findMany({ include: { resident: true, items: true, payments: true } })) {
    assert.equal(inv.resident?.unitId, inv.unitId);
    assert.equal(inv.items.reduce((sum, line) => sum + line.quantity * Number(line.unitPrice), 0), Number(inv.amount));
    const paid = inv.payments.filter(p => p.status === "Completed").reduce((sum, p) => sum + Number(p.amount), 0);
    assert.equal(paid >= Number(inv.amount), inv.status === "Paid");
    for (const line of inv.items) {
      const charge = charges.get(line.sourceKey!);
      assert(charge && charge.unitId === inv.unitId && charge.status === inv.status && charge.amount.equals(line.unitPrice));
      charges.delete(line.sourceKey!);
    }
  }
  for (const p of await tx.payment.findMany({ where: { invoiceId: null } })) {
    const key = p.maintenanceFeeId ? "maintenanceFee:" + p.maintenanceFeeId : "utilityBill:" + p.utilityBillId;
    const charge = charges.get(key);
    assert(charge && charge.status === "Paid" && p.status === "Completed" && charge.amount.equals(p.amount));
    charges.delete(key);
  }
  assert.equal(charges.size, 0);
  console.log("Verified counts and relations:", counts);
}

async function main() {
  const url = localTarget();
  const mode = process.argv[2] ?? "--dry-run";
  assert(["--apply", "--dry-run", "--verify", "--backup"].includes(mode));
  if (mode === "--verify") return db.$transaction(verify, { timeout: 90000 });
  if (mode === "--backup" || mode === "--apply") backup(url);
  if (mode === "--backup") return;
  const rollback = new Error("Rehearsal complete");
  try {
    await db.$transaction(async tx => {
      const [target] = await tx.$queryRaw<{ name: string; schema: string }[]>`SELECT current_database() AS name, current_schema() AS schema`;
      assert(target.name === "skyhavenamo" && target.schema === "public");
      const count = await clean(tx);
      const master = await setup(tx);
      const homes = await property(tx);
      await amenities(tx, homes);
      await billing(tx, homes, master);
      await service(tx, homes, count);
      await arrivals(tx, homes);
      await communication(tx, homes);
      await syncCounters(tx);
      await verify(tx);
      if (mode !== "--apply") throw rollback;
    }, { timeout: 120000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    console.log("Myanmar demo data committed.");
  } catch (error) {
    if (error !== rollback) throw error;
    console.log("Rehearsal successful. All changes rolled back.");
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
