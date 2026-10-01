/**
 * Seeds the reference data a fresh install needs (roles, admin account, master
 * lookups, default settings). Safe to run repeatedly: existing rows are kept.
 *
 *   npx prisma db seed                 # reference data only
 *   SEED_DEMO=1 npx prisma db seed     # also adds a small demo building
 *
 * Admin credentials come from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
 * (defaults: admin@skyhaven.com / password123 — change it after first login).
 */
import { PrismaClient, Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import dayjs from "dayjs";

const prisma = new PrismaClient();

async function code(prefix: string) {
  const key = prefix.replace("{YEAR}", String(new Date().getFullYear()));
  const c = await prisma.counter.upsert({ where: { key }, create: { key, value: 1 }, update: { value: { increment: 1 } } });
  return `${key}-${String(c.value).padStart(3, "0")}`;
}

/** Creates a lookup row by unique name unless it already exists. */
async function ensure(model: string, prefix: string, rows: Record<string, unknown>[]) {
  const delegate = (prisma as any)[model];
  for (const row of rows) {
    const exists = await delegate.findFirst({ where: { name: row.name } });
    if (!exists) await delegate.create({ data: { code: await code(prefix), ...row } });
  }
}

const ALL_PERMISSIONS = [
  "property", "residents", "billing", "maintenance", "parking", "visitors",
  "amenities", "communication", "staff", "documents", "reports", "settings", "users",
];

async function seedReference() {
  await ensure("role", "ROL", [
    { name: "Super Admin", description: "Full system access including settings", permissions: ALL_PERMISSIONS },
    { name: "Admin", description: "Full access except system ownership", permissions: ALL_PERMISSIONS },
    { name: "Manager", description: "Can manage operations but no user/settings access", permissions: ALL_PERMISSIONS.filter((p) => p !== "users" && p !== "settings") },
    { name: "Staff", description: "Front desk, security and maintenance staff", permissions: ["visitors", "maintenance", "parking", "amenities"] },
  ]);

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@skyhaven.com").toLowerCase();
  const superAdmin = await prisma.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
  if (!(await prisma.user.findUnique({ where: { email } }))) {
    await prisma.user.create({
      data: {
        code: await code("USR"),
        email,
        name: "Admin User",
        password: await hash(process.env.SEED_ADMIN_PASSWORD ?? "password123", 10),
        roleId: superAdmin.id,
      },
    });
    console.log(`Created admin user ${email}`);
  }

  await ensure("unitType", "TYP", [
    { name: "Studio", size: 450, rooms: 1, price: 1200, color: "blue" },
    { name: "1 Bedroom", size: 750, rooms: 2, price: 1800, color: "green" },
    { name: "2 Bedroom", size: 1100, rooms: 3, price: 2500, color: "orange" },
    { name: "3 Bedroom", size: 1500, rooms: 4, price: 3200, color: "teal" },
    { name: "Penthouse", size: 2500, rooms: 5, price: 5000, color: "violet" },
  ]);
  await ensure("residentType", "RT", [
    { name: "Owner", description: "Property owner" },
    { name: "Tenant", description: "Property renter" },
  ]);
  await ensure("staffType", "ST", [
    { name: "Manager", description: "Department heads and managers" },
    { name: "Security Guard", description: "Security personnel and guards" },
    { name: "Cleaning Staff", description: "Housekeeping and cleaning" },
    { name: "Technician", description: "Maintenance technicians" },
    { name: "Front Desk", description: "Reception and concierge" },
  ]);
  await ensure("documentType", "DTYP", [
    { name: "Contract", description: "Legal agreements and vendor contracts" },
    { name: "Resident Form", description: "Forms submitted by residents" },
    { name: "Rules & Regulations", description: "Building rules and policies" },
    { name: "Financial Report", description: "Statements and audit reports" },
  ]);
  await ensure("paymentType", "PT", [
    { name: "Cash", description: "Direct cash payments" },
    { name: "Bank Transfer", description: "Direct bank deposits" },
    { name: "Mobile Wallet", description: "KBZPay, AYA Pay, Wave Money, etc." },
  ]);
  await ensure("paymentMethod", "PM", [
    { name: "Cash", type: "Cash" },
    { name: "KBZ Bank", type: "Bank Transfer" },
    { name: "AYA Bank", type: "Bank Transfer" },
    { name: "KBZPay", type: "Mobile Wallet" },
    { name: "AYA Pay", type: "Mobile Wallet" },
  ]);
  await ensure("utilityBillType", "UBT", [
    { name: "Electricity", description: "Monthly electricity consumption", unit: "kWh", rate: 0.15 },
    { name: "Water", description: "Monthly water consumption", unit: "Gallons", rate: 0.02 },
    { name: "Gas", description: "Cooking gas", unit: "m³", rate: 0.5 },
  ]);
  await ensure("requestType", "RQT", [
    { name: "Plumbing", description: "Water leaks, pipe bursts, etc.", category: "Maintenance" },
    { name: "Electrical", description: "Power outages, wiring issues, etc.", category: "Maintenance" },
    { name: "HVAC", description: "Air conditioning and ventilation", category: "Maintenance" },
    { name: "Cleaning", description: "Common area cleaning requests", category: "Service" },
  ]);

  const defaults: Record<string, Prisma.InputJsonValue> = {
    "company-profile": { companyName: "Futurehub Myanmar" },
    "condo-info": { condoName: "Sky Haven", officeHours: "09:00 - 17:00" },
    "currency-tax": { currencyCode: "USD", currencySymbol: "$", symbolPosition: "before", taxName: "Commercial Tax", taxRate: 0 },
    "notification-settings": { invoiceIssued: true, paymentReceived: true, paymentReminder: true, reminderDays: 3, defaultChannel: "SMS" },
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }
}

async function seedDemo() {
  if (await prisma.building.count()) {
    console.log("Demo data skipped: buildings already exist");
    return;
  }
  const [studio, oneBed, twoBed] = await Promise.all(
    ["Studio", "1 Bedroom", "2 Bedroom"].map((name) => prisma.unitType.findUniqueOrThrow({ where: { name } }))
  );
  const owner = await prisma.residentType.findUniqueOrThrow({ where: { name: "Owner" } });
  const tenant = await prisma.residentType.findUniqueOrThrow({ where: { name: "Tenant" } });

  const building = await prisma.building.create({ data: { code: await code("BLD"), name: "Tower A", address: "Yangon" } });
  const units = [];
  for (const level of [1, 2]) {
    const floor = await prisma.floor.create({ data: { code: await code("FL"), buildingId: building.id, name: `Floor ${level}`, level } });
    for (const [i, type] of [studio, oneBed, twoBed].entries()) {
      units.push(
        await prisma.unit.create({
          data: {
            code: await code("UNT"),
            unitNumber: `A-${level}0${i + 1}`,
            buildingId: building.id,
            floorId: floor.id,
            unitTypeId: type.id,
            monthlyFee: type.price,
          },
        })
      );
    }
  }

  const people = [
    { name: "U Aung Aung", unit: units[0], type: owner, phone: "+95 9 123 456 789" },
    { name: "Daw Su Su", unit: units[1], type: tenant, phone: "+95 9 987 654 321" },
    { name: "U Kyaw Min", unit: units[3], type: owner, phone: "+95 9 555 666 777" },
  ];
  for (const p of people) {
    const resident = await prisma.resident.create({
      data: { code: await code("RES"), name: p.name, unitId: p.unit.id, residentTypeId: p.type.id, phone: p.phone, moveInDate: dayjs().subtract(1, "year").toDate() },
    });
    await prisma.unit.update({ where: { id: p.unit.id }, data: { status: "Occupied" } });
    await prisma.invoice.create({
      data: {
        code: await code("INV-{YEAR}"),
        unitId: p.unit.id,
        residentId: resident.id,
        issueDate: dayjs().startOf("month").toDate(),
        dueDate: dayjs().startOf("month").add(14, "day").toDate(),
        amount: p.unit.monthlyFee,
        items: { create: [{ description: "Monthly Maintenance Fee", quantity: 1, unitPrice: p.unit.monthlyFee }] },
      },
    });
  }
  console.log(`Demo data: 1 building, ${units.length} units, ${people.length} residents`);
}

async function main() {
  await seedReference();
  if (process.env.SEED_DEMO) await seedDemo();
  console.log("Seed complete");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
