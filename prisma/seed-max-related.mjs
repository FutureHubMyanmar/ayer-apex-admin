import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { households, technicians, services, deliveries, concerns } from "./max-residence-data.mjs";

const url = new URL(process.env.DATABASE_URL);
assert(url.protocol === "postgresql:" && ["localhost", "127.0.0.1"].includes(url.hostname)
  && url.pathname === "/max_residence", "Expected local max_residence");
const marker = "max-residence-households-v1";
const count = 20;
const day = 86400000;
const offset = 390 * 60000;
const today = Math.floor((Date.now() + offset) / day) * day - offset;
const at = (days, hour = 9, minute = 0) => new Date(today + days * day + (hour * 60 + minute) * 60000);
const monthOf = date => new Date(date.getTime() + offset).toISOString().slice(0, 7);

async function seed(tx) {
  if (await tx.setting.findUnique({ where: { key: marker } })) {
    console.log("MAX household seed already applied. No changes.");
    return;
  }
  await tx.setting.findUniqueOrThrow({ where: { key: "max-residence-plan-v1" } });
  assert.equal(await tx.unit.count(), 434);
  assert.equal(households.length, count);
  assert.equal(technicians.length, count);
  const units = [];
  for (const tower of ["MAX-A", "MAX-B"]) {
    const available = await tx.unit.findMany({
      where: { building: { code: tower }, status: "Available", monthlyFee: 0, residents: { none: {} } },
      orderBy: [{ floor: { level: "asc" } }, { unitNumber: "asc" }],
    });
    assert(available.length >= 10, "Expected ten vacant MAX homes per tower");
    for (let i = 0; i < 10; i++) units.push(available[Math.floor((i + 0.5) * available.length / 10)]);
  }

  async function lookup(table, name) {
    return (await tx[table].findFirstOrThrow({ where: { name, status: "Active" } })).id;
  }
  const owner = await lookup("residentType", "Owner");
  const tenant = await lookup("residentType", "Tenant");
  const staffTypeId = await lookup("staffType", "Technician");
  const documentTypeId = await lookup("documentType", "Resident Form");
  const methods = [];
  for (const method of ["KBZPay", "AYA Pay", "KBZ Bank", "Cash", "AYA Bank"]) {
    methods.push(await lookup("paymentMethod", method));
  }
  // Keep the reference seed's other tariffs unchanged.
  const rate = 250;
  const electricity = await tx.utilityBillType.create({ data: {
    code: "MAX-DEMO-KWH", name: "MAX Electricity (MMK)", unit: "kWh", rate,
    description: "Sample residential rate for MAX Residence",
  } });
  const currency = await tx.setting.findUniqueOrThrow({ where: { key: "currency-tax" } });
  assert(["USD", "MMK"].includes(currency.value.currencyCode), "Check MAX currency first");
  if (currency.value.currencyCode !== "MMK") {
    for (const table of ["invoice", "payment", "expense", "maintenanceFee", "utilityBill", "parkingFee", "refund", "evChargingBill"]) {
      assert.equal(await tx[table].count(), 0, "Cannot change currency with existing " + table);
    }
    await tx.setting.update({ where: { key: currency.key }, data: { value: {
      ...currency.value, currencyCode: "MMK", currencySymbol: "Ks", symbolPosition: "after",
    } } });
  }

  // Insertion order follows foreign keys. IDs are allocated before bulk inserts.
  const batches = new Map();
  for (const [i, unit] of units.entries()) {
    const n = String(i + 1).padStart(2, "0");
    function add(table, prefix, data) {
      const row = prefix ? { id: randomUUID(), code: "MAX-" + prefix + "-" + n, ...data } : data;
      if (!batches.has(table)) batches.set(table, []);
      batches.get(table).push(row);
      return row.id;
    }
    const [name, relative, relation, age, visitorName, model] = households[i];
    const unitId = unit.id;
    const tower = i < 10 ? "Tower A" : "Tower B";
    const moveInDate = at(-380 + i * 12);
    const monthlyFee = Math.round(unit.size * 100 / 1000) * 1000;
    assert(monthlyFee > 0);
    await tx.unit.update({ where: { id: unitId }, data: { status: "Occupied", monthlyFee } });
    const residentId = add("resident", "RES", {
      name, unitId, residentTypeId: i % 3 === 1 ? tenant : owner, moveInDate,
      email: "max.home" + n + "@example.invalid", createdAt: moveInDate,
    });
    add("familyMember", "FAM", { residentId, name: relative, relation, age });
    add("moveRequest", "MOVE", { unitId, residentName: name, type: "Move In", date: moveInDate,
      status: "Completed", remark: "Lift reserved and keys collected", createdAt: at(-387 + i * 12) });
    add("document", "DOC", { documentTypeId, name: "Move-in form - " + unit.unitNumber,
      date: moveInDate, remark: "Occupant: " + name });

    // A settled prior-month invoice and separate current utility and parking charges.
    const month = monthOf(at(0));
    const first = new Date(month + "-01T09:00:00+06:30");
    const issueDate = new Date(first.getTime() - 10 * day);
    const dueDate = new Date(first.getTime() - day);
    const billedMonth = monthOf(issueDate);
    const feeId = add("maintenanceFee", "FEE", { unitId, amount: monthlyFee, month: billedMonth,
      dueDate, status: "Paid", createdAt: issueDate });
    const invoiceId = add("invoice", "INV", { unitId, residentId, amount: monthlyFee, issueDate,
      dueDate, status: "Paid", createdAt: issueDate });
    add("invoiceItem", null, { invoiceId, sourceKey: "maintenanceFee:" + feeId,
      description: "Maintenance fee - " + billedMonth + " - " + unit.unitNumber, quantity: 1, unitPrice: monthlyFee });
    const date = new Date(issueDate.getTime() + (1 + i % 8) * day);
    add("payment", "PAY", { invoiceId, residentId, paymentMethodId: methods[i % methods.length],
      amount: monthlyFee, date, createdAt: date, reference: "MAX-" + billedMonth + "-" + n, status: "Completed" });
    const reading = 125 + (i * 47) % 260;
    add("utilityBill", "ELEC", { unitId, typeId: electricity.id, reading, amount: reading * rate,
      month, dueDate: at(7) });

    const parking = 45000;
    const slotId = add("parkingSlot", "B1", { unitId, zone: tower + " Basement 1", monthlyFee: parking, status: "Occupied" });
    const vehicleId = add("vehicle", "CAR", { unitId, slotId, ownerName: name, model, plateNumber: "YGN 5Q-74" + n });
    add("parkingFee", "PARK", { vehicleId, slotId, amount: parking, date: new Date(first.getTime() - 9 * 3600000) });

    const visit = -1 - i;
    const purpose = ["Family lunch", "Home tutoring", "Visiting friends", "Furniture inspection"][i % 4];
    const vehicleNo = "YGN 7R-63" + n;
    const guest = { hostUnitId: unitId, visitorName, purpose };
    add("visitorPass", "PASS", { ...guest, invitedByResidentId: residentId, vehicleNo,
      validFrom: at(visit, 10), validTo: at(visit, 15), status: "Expired", createdAt: at(visit - 1) });
    add("visitorApproval", "APR", { ...guest, requestedAt: at(visit, 10, 5), status: "Approved", createdAt: at(visit, 10, 5) });
    add("visitor", "VIS", { unitId, name: visitorName, purpose, checkIn: at(visit, 10, 10),
      expectedOut: at(visit, 15), checkOut: at(visit, 13, 30), status: "Checked Out", createdAt: at(visit, 10, 10) });
    add("guestParking", "GP", { hostUnitId: unitId, guestName: visitorName, plateNumber: vehicleNo,
      slot: "G-" + (1 + i % 5), arrival: at(visit, 10, 12), departure: at(visit, 13, 25), status: "Departed" });
    const [company, item] = deliveries[i % deliveries.length];
    add("delivery", "DLV", { unitId, recipientName: name, company, item, arrival: at(visit, 12),
      departure: at(visit, 12, 10), status: "Delivered" });
    const kind = ["GYM", "POOL", "MEETING", "BBQ", "EVENT"][i % 5];
    add("amenityBooking", "BOOK", { unitId, residentId, kind, startAt: at(i + 1, 16), endAt: at(i + 1, 17),
      guests: [0, 1, 3, 4, 8][i % 5], status: i % 4 ? "Approved" : "Pending" });

    const [category, description, task, equipment, inspection] = services[i % services.length];
    const worker = technicians[i];
    const staffId = add("staff", "STAFF", { name: worker, staffTypeId, department: "Maintenance",
      position: category + " Technician", joinDate: at(-550 + i * 5) });
    const technicianId = add("technician", "TECH", { name: worker, specialty: category });
    const serviceDay = -2 - i;
    add("shift", "SHIFT", { staffId, date: at(serviceDay, 0), startTime: "08:00", endTime: "17:00", status: "Completed" });
    add("attendance", "ATT", { staffId, date: at(serviceDay, 0), checkIn: "07:55", checkOut: "17:05" });
    const priority = category === "Electrical" ? "High" : "Medium";
    const status = i < 3 ? "In Progress" : "Completed";
    const requestId = add("maintenanceRequest", "REQ", { unitId, staffId, technicianId, category,
      categories: [category], description, priority, date: at(serviceDay, 8), createdAt: at(serviceDay, 8),
      approvedAt: at(serviceDay, 9), status });
    const workOrderId = add("workOrder", "WO", { requestId, staffId, technicianId, task, category,
      location: tower + " / " + unit.unitNumber, priority, date: at(serviceDay, 10),
      createdAt: at(serviceDay, 9), status, department: "Maintenance" });
    add("workOrderAssignee", null, { workOrderId, staffId });
    add("preventiveTask", "PM", { equipment, location: tower, frequency: "Monthly",
      nextDue: at(i + 1), lastService: at(i - 29), assignedTo: worker, checklist: [inspection, "Record findings"] });
    const [subject, problem, suggestion] = concerns[i % concerns.length];
    add("complaint", "CMP", { unitId, residentId, subject, description: tower + ": " + problem,
      date: at(visit - 1), status: i < 5 ? "Pending" : "Resolved",
      ...(i < 5 ? {} : { response: "The duty manager inspected the area and updated the daily checklist.", respondedAt: at(visit) }) });
    add("feedback", "FB", { unitId, residentId, subject, message: suggestion, date: at(visit, 14) });
  }

  const counts = {};
  for (const [table, data] of batches) {
    assert.equal(data.length, count, table);
    const inserted = await tx[table].createMany({ data });
    assert.equal(inserted.count, count, table);
    counts[table] = inserted.count;
  }
  await tx.setting.create({ data: { key: marker, value: counts } });
  return counts;
}

const db = new PrismaClient();
try {
  const counts = await db.$transaction(seed, { isolationLevel: "Serializable", timeout: 60000 });
  if (counts) console.table(counts);
} finally {
  await db.$disconnect();
}
