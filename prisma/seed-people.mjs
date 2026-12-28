import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const url = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  throw new Error("The people demo seed requires local PostgreSQL.");
}
const db = new PrismaClient();
const marker = "demo-people-directory-v1";
const code = (kind, i) => "DEMO-DIR-" + kind + "-" + String(i + 1).padStart(2, "0");
const daysAgo = days => new Date(Date.now() - days * 86400000);
const email = (kind, i) => kind + (i + 1) + "@directory.example.invalid";

const employees = [
  ["Thiri Aung", "Receptionist", "Front Desk", "Active"],
  ["Min Htet", "Security Officer", "Security", "Active"],
  ["May Nadi", "Accounts Assistant", "Finance", "Active"],
  ["Zaw Lin", "Electrician", "Maintenance", "On Leave"],
  ["Ei Phyu", "Housekeeper", "Cleaning", "Active"],
  ["Ko Wai", "Receptionist", "Front Desk", "Resigned"],
];
const residents = ["Su Myat", "Aung Kyaw", "Hnin Pwint", "Ye Min", "Khin Mar", "Wai Yan"];
const families = ["Thant Zin", "May Thu", "Zin Mar", "Lin Htet", "Myat Noe", "Aye Mon"];

async function seed(tx, password) {
  if (await tx.setting.findUnique({ where: { key: marker } })) return false;
  await tx.setting.create({ data: { key: marker, value: true } });

  const roles = {};
  for (const [i, [label, permissions]] of [
    ["Office", ["reports"]], ["Resident", []],
  ].entries()) {
    const role = await tx.role.create({ data: { code: code("ROLE", label === "Resident" ? 3 : i), name: "Demo " + label, permissions } });
    roles[label] = role.id;
  }

  async function account(i, name, roleId, status = "Active") {
    return tx.user.create({ data: {
      code: code("USR", i), name, email: email("user", i), password, roleId, status,
      lastLogin: status === "Pending" ? null : daysAgo(i + 1),
    } });
  }
  await account(0, "Nway Oo", roles.Office);
  await account(1, "Htet Mon", roles.Office, "Pending");
  await account(2, "Thet Paing", roles.Office, "Suspended");

  const staffIds = [];
  for (const [i, [name, position, department, status]] of employees.entries()) {
    const role = await tx.role.upsert({
      where: { name: department }, update: {},
      create: { name: department, code: code("DEPT-ROLE", i) },
    });
    const linked = i < 2 ? await account(i + 3, name, role.id) : null;
    const staff = await tx.staff.create({ data: {
      code: code("EMP", i), name, position, department, status,
      userId: linked?.id, roleId: linked ? null : role.id,
      email: linked?.email ?? email("staff", i), phone: "09 000 100 00" + i,
      joinDate: daysAgo(360 + i), mobilePassword: password, lastMobileLogin: daysAgo(i + 1),
    } });
    staffIds.push(staff.id);
    await tx.shift.create({ data: { code: code("SHIFT", i), staffId: staff.id, date: daysAgo(14), startTime: "08:00", endTime: "16:00", status: "Completed" } });
    await tx.attendance.create({ data: { code: code("ATT", i), staffId: staff.id, date: daysAgo(14), checkIn: "08:00", checkOut: "16:00", status: "Present" } });
  }

  const building = await tx.building.create({ data: { code: code("BLD", 0), name: "Demo Garden Tower", address: "Yangon" } });
  const floor = await tx.floor.create({ data: { code: code("FL", 0), buildingId: building.id, name: "First Floor", level: 1 } });
  const gym = await tx.amenity.create({ data: { code: code("GYM", 0), title: "Demo Garden Gym", location: building.name, capacity: 8 } });
  for (const [i, name] of residents.entries()) {
    const movedOut = i === residents.length - 1;
    const unit = await tx.unit.create({ data: {
      code: code("UNIT", i), unitNumber: "DEMO-G" + (101 + i), buildingId: building.id, floorId: floor.id,
      layoutX: i, layoutY: 0, status: movedOut ? "Available" : "Occupied", monthlyFee: 50000,
    } });
    const typeName = i % 2 ? "Tenant" : "Owner";
    const type = await tx.residentType.upsert({ where: { name: typeName }, update: {}, create: { code: code("RT", i), name: typeName } });
    const resident = await tx.resident.create({ data: {
      code: code("RES", i), name, unitId: unit.id, residentTypeId: type.id, roleId: roles.Resident,
      email: email("resident", i), phone: "09 000 200 00" + i, status: movedOut ? "Moved Out" : "Active",
      moveInDate: daysAgo(180 + i), moveOutDate: movedOut ? daysAgo(2) : null,
      appPassword: movedOut ? null : password, lastAppLogin: daysAgo(7 + i),
    } });
    await tx.familyMember.create({ data: { code: code("FAM", i), residentId: resident.id, name: families[i], relation: "Spouse", age: 32 + i } });
    const home = { residentId: resident.id, unitId: unit.id };
    const paid = i % 2 === 0;
    const invoice = await tx.invoice.create({ data: {
      code: code("INV", i), ...home, issueDate: daysAgo(14), dueDate: daysAgo(-3), amount: 50000,
      status: paid ? "Paid" : "Unpaid", items: { create: { description: "Monthly maintenance fee", unitPrice: 50000 } },
    } });
    if (paid) await tx.payment.create({ data: { code: code("PAY", i), invoiceId: invoice.id, residentId: resident.id, amount: 50000, date: daysAgo(7) } });
    await tx.visitorPass.create({ data: { code: code("PASS", i), visitorName: families[(i + 1) % families.length], hostUnitId: unit.id,
      invitedByResidentId: resident.id, purpose: "Family visit", validFrom: daysAgo(8), validTo: daysAgo(7), status: "Expired" } });
    await tx.amenityBooking.create({ data: { code: code("BOOK", i), ...home, kind: "GYM", amenityId: gym.id,
      startAt: daysAgo(9 + i), endAt: new Date(+daysAgo(9 + i) + 3600000), status: "Completed" } });
    await tx.maintenanceRequest.create({ data: { code: code("REQ", i), unitId: unit.id, staffId: staffIds[3],
      category: "Electrical", description: "Replace the entrance light in " + unit.unitNumber, date: daysAgo(12), status: paid ? "Completed" : "Pending" } });
  }
  return true;
}

try {
  const password = await bcrypt.hash(process.env.SEED_PEOPLE_PASSWORD || randomBytes(24).toString("hex"), 10);
  const added = await db.$transaction(tx => seed(tx, password), { isolationLevel: "Serializable", timeout: 60000 });
  console.log(added ? "Seeded 3 users, 6 employees and 6 residents with roles and related records." : "People directory demo is already seeded.");
} finally {
  await db.$disconnect();
}
