/**
 * MAX Residence - English fixtures for local PostgreSQL.
 * From the project root: node --env-file=.env prisma/seed-max-all.mjs
 * Optional --full-plan uses all 434 homes in the configured database.
 * Requires the project's installed packages, migrations and GLB. No other seeders.
 * Do not use the demo accounts or simulated device identifiers in production.
 */
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import dayjs from "dayjs";

const ALL_PERMISSIONS = [
  "property", "residents", "billing", "maintenance", "parking", "visitors",
  "amenities", "communication", "staff", "documents", "reports", "settings", "users",
];
const adminPermissions = [...ALL_PERMISSIONS, "dashboard.view", "dashboard.my.view", "dashboard.system.view",
  "dashboard.create", "dashboard.editAny", "dashboard.archive", "dashboard.export"];
const baseRoles = [
  { name: "Super Admin", description: "Full system access including settings", permissions: adminPermissions },
  { name: "Admin", description: "Full access except system ownership", permissions: adminPermissions },
  { name: "Manager", description: "Can manage operations but no user/settings access", permissions: ALL_PERMISSIONS.filter((p) => p !== "users" && p !== "settings") },
  { name: "Staff", description: "Front desk, security and maintenance staff", permissions: ["visitors", "maintenance", "parking", "amenities"] },
];

// Installation paths never create demo databases or load the architectural model.
const args = process.argv.slice(2);
if (args[0] === "--desktop" || args[0] === "--reference-only") {
  assert.equal(args.length, 1, "Choose a single setup mode");
  await setupApplication(args[0] === "--desktop");
} else {
  await seedMaxResidence();
}

async function setupApplication(desktop) {
  const prisma = new PrismaClient();
  try {
    if (desktop && process.env.SEED_DESKTOP_PEOPLE_ONLY === "1") {
      await seedDesktopPeople();
      return;
    }
    await seedReference();
    if (desktop) {
      await seedDesktopTowers();
      await seedDesktopPeople();
    }
  } finally {
    await prisma.$disconnect();
  }

  async function code(prefix, db = prisma) {
    const key = prefix.replace("{YEAR}", String(new Date().getFullYear()));
    const c = await db.counter.upsert({
      where: { key },
      create: { key, value: 1 },
      update: { value: { increment: 1 } },
    });
    return `${key}-${String(c.value).padStart(3, "0")}`;
  }

  async function seedDesktopTowers() {
    const towers = [
      { letter: "A", color: "blue" },
      { letter: "B", color: "violet" },
    ];
    const floorsPerTower = 20;
    const columns = 5;
    const rows = 2;
    const unitsPerFloor = columns * rows;
    const totalUnits = towers.length * floorsPerTower * unitsPerFloor;
    const created = await prisma.$transaction(async (db) => {
      // The complete property layout is committed together so startup can retry it safely.
      if (await db.building.count())
        return false;
      const unitType = await db.unitType.findUniqueOrThrow({ where: { name: "1 Bedroom" } });
      const counter = await db.counter.upsert({
        where: { key: "UNT" },
        create: { key: "UNT", value: totalUnits },
        update: { value: { increment: totalUnits } },
      });
      let nextUnitCode = counter.value - totalUnits;
      const units = [];
      for (const { letter, color } of towers) {
        const building = await db.building.create({
          data: { code: await code("BLD", db), name: `Tower ${letter}`, color, layoutCols: columns, layoutRows: rows },
        });
        for (let level = 1; level <= floorsPerTower; level++) {
          const floor = await db.floor.create({
            data: { code: await code("FL", db), name: `Floor ${level}`, buildingId: building.id, level },
          });
          for (let index = 0; index < unitsPerFloor; index++) {
            units.push({
              code: `UNT-${String(++nextUnitCode).padStart(3, "0")}`,
              unitNumber: `${letter}-${level}${String(index + 1).padStart(2, "0")}`,
              buildingId: building.id,
              floorId: floor.id,
              unitTypeId: unitType.id,
              size: unitType.size,
              layoutX: index % columns,
              layoutY: Math.floor(index / columns),
            });
          }
        }
      }
      await db.unit.createMany({ data: units });
      return true;
    }, { isolationLevel: "Serializable", timeout: 60000 });
    if (created)
      console.log(`Seeded Tower A and Tower B with ${totalUnits} available units.`);
  }
  /** Creates a lookup row by unique name unless it already exists. */

  async function ensure(model, prefix, rows) {
    const delegate = prisma[model];
    for (const row of rows) {
      const exists = await delegate.findFirst({ where: { name: row.name } });
      if (!exists)
        await delegate.create({ data: { code: await code(prefix), ...row } });
    }
  }
  async function seedReference() {
    await ensure("role", "ROL", baseRoles);
    const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@skyhaven.com").toLowerCase();
    const superAdmin = await prisma.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
    if (!(await prisma.user.findUnique({ where: { email } }))) {
      await prisma.user.create({
        data: {
          code: await code("USR"),
          email,
          name: "Admin User",
          password: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD ?? "admin123", 10),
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
      { name: "Service Apartment", isServiceApartment: true, color: "cyan" },
      { name: "Office", isOffice: true, color: "indigo" },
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
      { name: "KBZ Bank", type: "Bank Transfer", account: "0123456789012" },
      { name: "AYA Bank", type: "Bank Transfer", account: "20019283746" },
      { name: "KBZPay", type: "Mobile Wallet", account: "09421001122" },
      { name: "AYA Pay", type: "Mobile Wallet", account: "09795223344" },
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
    const defaults = {
      "company-profile": { companyName: "Futurehub Myanmar", phone: "+95 9 123 456 789", email: "info@futurehub.com.mm", address: "Kabar Aye Pagoda Road, Yangon" },
      "condo-info": { condoName: "Sky Haven", officeHours: "08:30 - 18:00", hotline: "+95 9 777 000 111" },
      "currency-tax": { currencyCode: "USD", currencySymbol: "$", symbolPosition: "before", taxName: "Commercial Tax", taxRate: 0 },
      "notification-settings": { invoiceIssued: true, paymentReceived: true, paymentReminder: true, reminderDays: 3, defaultChannel: "SMS" },
    };
    for (const [key, value] of Object.entries(defaults)) {
      await prisma.setting.upsert({ where: { key }, create: { key, value }, update: {} });
    }
  }

  async function seedResidents(db, unitsMap, requireAvailableUnits = false) {
    const owner = await db.residentType.findUniqueOrThrow({ where: { name: "Owner" } });
    const tenant = await db.residentType.findUniqueOrThrow({ where: { name: "Tenant" } });
    console.log("Creating residents & family members...");
    const residentsData = [
      { name: "U Aung Myint", unitNumber: "A-101", type: owner, phone: "+95 9 421 001 122", email: "aungmyint@gmail.com", nrc: "12/BAHANA(N)045123", monthsAgo: 16 },
      { name: "Daw Su Su Hlaing", unitNumber: "A-102", type: tenant, phone: "+95 9 795 223 344", email: "susu.hlaing@yahoo.com", nrc: "12/KAMAYA(N)089234", monthsAgo: 8 },
      { name: "U Kyaw Min Htet", unitNumber: "A-103", type: owner, phone: "+95 9 250 114 455", email: "kyawmin.htet@gmail.com", nrc: "12/LATHA(N)012987", monthsAgo: 14 },
      { name: "Daw Khin Khin Aye", unitNumber: "A-201", type: tenant, phone: "+95 9 450 334 455", email: "khinkhinaye@gmail.com", nrc: "12/DAGANA(N)055678", monthsAgo: 5 },
      { name: "Dr. Thant Zin Oo", unitNumber: "A-202", type: owner, phone: "+95 9 977 889 900", email: "dr.thantzin@outlook.com", nrc: "14/YAKANA(N)033445", monthsAgo: 24 },
      { name: "Daw Hla Hla Win", unitNumber: "A-204", type: tenant, phone: "+95 9 788 112 233", email: "hlahlawin.mdy@gmail.com", nrc: "09/MAMANA(N)099887", monthsAgo: 3 },
      { name: "U Zaw Lin Naing", unitNumber: "A-301", type: owner, phone: "+95 9 261 445 566", email: "zawlin.naing@gmail.com", nrc: "12/MAYAKA(N)077654", monthsAgo: 12 },
      { name: "Daw May Thet Tun", unitNumber: "A-302", type: owner, phone: "+95 9 954 332 211", email: "maythettun@gmail.com", nrc: "12/SANCHA(N)044321", monthsAgo: 18 },
      { name: "U Thein Han", unitNumber: "A-303", type: tenant, phone: "+95 9 448 667 788", email: "theinhan.ygn@gmail.com", nrc: "12/AHLANA(N)022119", monthsAgo: 2 },
      { name: "U Myo Min Thu", unitNumber: "A-401", type: owner, phone: "+95 9 777 999 001", email: "myominthu@skyhaven.com", nrc: "12/BAHANA(N)001122", monthsAgo: 10 },
      { name: "Daw Nilar Win", unitNumber: "B-101", type: tenant, phone: "+95 9 250 998 877", email: "nilarwin.mm@gmail.com", nrc: "12/OUKAMA(N)034567", monthsAgo: 1 },
      { name: "U Min Kyaw Thu", unitNumber: "B-103", type: owner, phone: "+95 9 420 554 433", email: "minkyawthu@gmail.com", nrc: "12/KAMAYA(N)067890", monthsAgo: 20 },
      { name: "Daw Yu Yu Maw", unitNumber: "B-201", type: owner, phone: "+95 9 799 443 322", email: "yuyumaw@outlook.com", nrc: "12/YAKANA(N)012345", monthsAgo: 7 },
      { name: "U Soe Moe Aung", unitNumber: "B-202", type: tenant, phone: "+95 9 965 221 100", email: "soemoeaung@gmail.com", nrc: "07/THAYANA(N)088776", monthsAgo: 4 },
      { name: "Daw Tin Tin Aye", unitNumber: "B-203", type: owner, phone: "+95 9 452 778 899", email: "tintinaye@gmail.com", nrc: "12/BAHANA(N)099112", monthsAgo: 15 },
      { name: "U Aung Ko Lat", unitNumber: "B-301", type: owner, phone: "+95 9 988 334 455", email: "aungkolat@gmail.com", nrc: "12/DAGANA(N)044556", monthsAgo: 0 },
    ];
    const residentsMap = new Map();
    if (requireAvailableUnits && residentsData.some(({ unitNumber }) => unitsMap.get(unitNumber)?.status !== "Available")) {
      return residentsMap;
    }
    for (const r of residentsData) {
      const unit = unitsMap.get(r.unitNumber);
      const moveDate = dayjs().subtract(r.monthsAgo, "month").toDate();
      const createdResident = await db.resident.create({
        data: {
          code: await code("RES", db),
          name: r.name,
          unitId: unit?.id,
          residentTypeId: r.type.id,
          phone: r.phone,
          email: r.email,
          nrc: r.nrc,
          moveInDate: moveDate,
          createdAt: moveDate,
          status: "Active",
        },
      });
      residentsMap.set(r.unitNumber, createdResident);
    }
    // Family members
    const rA101 = residentsMap.get("A-101");
    if (rA101) {
      await db.familyMember.create({ data: { code: await code("FAM", db), name: "Daw Mya Mya Khin", relation: "Spouse", residentId: rA101.id, age: 46, phone: "+95 9 421 001 123" } });
      await db.familyMember.create({ data: { code: await code("FAM", db), name: "Ma Thazin Aung", relation: "Daughter", residentId: rA101.id, age: 19 } });
    }
    const rA202 = residentsMap.get("A-202");
    if (rA202) {
      await db.familyMember.create({ data: { code: await code("FAM", db), name: "Dr. Khin Marlar", relation: "Spouse", residentId: rA202.id, age: 44, phone: "+95 9 977 889 901" } });
      await db.familyMember.create({ data: { code: await code("FAM", db), name: "Mg Min Thant", relation: "Son", residentId: rA202.id, age: 14 } });
    }
    const rA401 = residentsMap.get("A-401");
    if (rA401) {
      await db.familyMember.create({ data: { code: await code("FAM", db), name: "Daw Ei Ei Phyu", relation: "Spouse", residentId: rA401.id, age: 39, phone: "+95 9 777 999 002" } });
    }
    return residentsMap;
  }

  async function seedMoveRequests(db, unitsMap) {
    await db.moveRequest.create({
      data: {
        code: await code("MV", db),
        type: "Move In",
        residentName: "Ko Wai Yan",
        phone: "+95 9 971 122 334",
        unitId: unitsMap.get("A-402")?.id,
        date: dayjs().add(5, "day").toDate(),
        remark: "Scheduled freight elevator reservation required for furniture move",
        status: "Pending",
      },
    });
    await db.moveRequest.create({
      data: {
        code: await code("MV", db),
        type: "Move In",
        residentName: "Daw Nilar Win",
        phone: "+95 9 250 998 877",
        unitId: unitsMap.get("B-101")?.id,
        date: dayjs().subtract(1, "month").toDate(),
        remark: "Move-in inspection completed smoothly",
        status: "Approved",
      },
    });
    await db.moveRequest.create({
      data: {
        code: await code("MV", db),
        type: "Move Out",
        residentName: "Daw Cherry Myint",
        phone: "+95 9 444 555 666",
        unitId: unitsMap.get("B-102")?.id,
        date: dayjs().subtract(14, "day").toDate(),
        remark: "Deposit refund processed and keys handed back",
        status: "Completed",
      },
    });
  }

  async function seedStaff(db) {
    console.log("Creating staff...");
    const managerType = await db.staffType.findFirst({ where: { name: "Manager" } });
    const guardType = await db.staffType.findFirst({ where: { name: "Security Guard" } });
    const frontDeskType = await db.staffType.findFirst({ where: { name: "Front Desk" } });
    const cleanType = await db.staffType.findFirst({ where: { name: "Cleaning Staff" } });
    const techType = await db.staffType.findFirst({ where: { name: "Technician" } });
    const staffMembers = [
      { name: "Daw Thinzar Nwe", email: "thinzar.nwe@skyhaven.com", phone: "+95 9 791 234 567", typeId: managerType?.id, position: "General Property Manager", department: "Management" },
      { name: "U Min Thu", email: "minthu@skyhaven.com", phone: "+95 9 421 889 900", typeId: managerType?.id, position: "Operations Manager", department: "Operations" },
      { name: "Daw May Phyo", email: "mayphyo@skyhaven.com", phone: "+95 9 977 123 456", typeId: frontDeskType?.id, position: "Front Desk Supervisor", department: "Customer Service" },
      { name: "Ko Hein Min", email: "heinmin@skyhaven.com", phone: "+95 9 250 654 321", typeId: frontDeskType?.id, position: "Receptionist", department: "Customer Service" },
      { name: "U Kyaw Soe", email: "kyawsoe@skyhaven.com", phone: "+95 9 788 998 877", typeId: guardType?.id, position: "Chief Security Officer", department: "Security" },
      { name: "Ko Zaw Myo", email: "zawmyo@skyhaven.com", phone: "+95 9 450 112 233", typeId: guardType?.id, position: "Security Guard (Day Shift)", department: "Security" },
      { name: "Daw Hnin Wai", email: "hninwai@skyhaven.com", phone: "+95 9 261 778 899", typeId: cleanType?.id, position: "Housekeeping Lead", department: "Housekeeping" },
      { name: "U Tun Tun", email: "tuntun@skyhaven.com", phone: "+95 9 421 112 233", typeId: techType?.id, position: "Senior Electrician", department: "Maintenance" },
    ];
    for (const s of staffMembers) {
      const emp = await db.staff.create({
        data: {
          code: await code("EMP", db),
          name: s.name,
          email: s.email,
          phone: s.phone,
          staffTypeId: s.typeId,
          position: s.position,
          department: s.department,
          joinDate: dayjs().subtract(1, "year").toDate(),
          status: "Active",
        },
      });
      // Attendance for today
      await db.attendance.create({
        data: {
          code: await code("AT", db),
          staffId: emp.id,
          date: dayjs().startOf("day").toDate(),
          checkIn: "08:25",
          status: "Present",
        },
      });
      // Shift
      await db.shift.create({
        data: {
          code: await code("SHF", db),
          staffId: emp.id,
          date: dayjs().startOf("day").toDate(),
          startTime: "08:30",
          endTime: "17:30",
          status: "Scheduled",
        },
      });
    }
  }

  async function seedDesktopPeople() {
    const marker = "desktop-people-seed-v1";
    await prisma.$transaction(async (db) => {
      if (await db.setting.findUnique({ where: { key: marker } }))
        return;
      const towers = await db.building.findMany({
        orderBy: { name: "asc" },
        select: { name: true, _count: { select: { units: true } } },
      });
      if (towers.length !== 2 || towers[0].name !== "Tower A" || towers[1].name !== "Tower B" ||
        towers.some(tower => tower._count.units !== 200))
        return;
      if (!(await db.staff.count()))
        await seedStaff(db);
      if (!(await db.resident.count())) {
        const units = await db.unit.findMany({ select: { id: true, unitNumber: true, status: true } });
        const unitsMap = new Map(units.map(unit => [unit.unitNumber, unit]));
        const residents = await seedResidents(db, unitsMap, true);
        if (residents.size) {
          const occupiedUnits = [...residents.keys()].map(number => unitsMap.get(number).id);
          await db.unit.updateMany({ where: { id: { in: occupiedUnits } }, data: { status: "Occupied" } });
          if (!(await db.moveRequest.count()))
            await seedMoveRequests(db, unitsMap);
        }
      }
      await db.setting.create({ data: { key: marker, value: true } });
    }, { isolationLevel: "Serializable", timeout: 60000 });
  }
}

async function seedMaxResidence() {
  process.chdir(fileURLToPath(new URL("../", import.meta.url)));
  const full = process.argv.includes("--full-plan");
  const adminEmail = full ? "admin@ayerapex.com" : "admin@max.example";
  assert(process.argv.slice(2).every(a => a === "--full-plan"), "Only --full-plan is supported");
  const url = new URL(process.env.DATABASE_URL);
  assert(["postgres:", "postgresql:"].includes(url.protocol) && ["localhost", "127.0.0.1"].includes(url.hostname),
    "Local PostgreSQL required");
  const dbName = decodeURIComponent(url.pathname.slice(1));
  assert(/^[a-zA-Z0-9_-]+$/.test(dbName) && !/^(postgres|template[01])$/i.test(dbName),
    "Set DATABASE_URL to an existing local application database");
  const marker = "max-all-seed-v1";
  const credentials = ".local/" + dbName + "-login.txt";
  const count = 20;
  const number = i => String(i + 1).padStart(2, "0");
  const list = text => text.split("|");

  const day = 86400000;
  const offset = 390 * 60000;
  const today = Math.floor((Date.now() + offset) / day) * day - offset;
  const at = (days, hour = 9, minute = 0) => new Date(today + days * day + (hour * 60 + minute) * 60000);
  const monthOf = date => new Date(date.getTime() + offset).toISOString().slice(0, 7);

  // Fictional households, guests and maintenance contractors. All amounts are MMK.
  const households = [
    ["Aung Min Khant", "Thiri Hlaing", "Spouse", 36, "Htet Naing", "Toyota Wish"],
    ["Khin May Oo", "Khin May Thu", "Sister", 27, "Phyo Htet", "Honda Fit"],
    ["Zaw Lin Tun", "Mya Thandar", "Mother", 64, "Kyaw Moe", "Toyota Crown"],
    ["Su Myat Mon", "Nay Lin", "Spouse", 39, "Thazin Wai", "Suzuki Swift"],
    ["Min Ko Latt", "Min Thant", "Son", 13, "Hla Myint", "Nissan Note"],
    ["Ei Ei Khaing", "Tun Aye", "Father", 68, "Moe Sandar", "Toyota Vitz"],
    ["Hein Htet Aung", "Thet Hnin", "Spouse", 31, "Aung Zeya", "Honda Grace"],
    ["Nandar Win", "Thiri Win", "Daughter", 16, "May Thu", "Suzuki Ciaz"],
    ["Kaung Myat Soe", "Ye Myat Soe", "Brother", 23, "Aye Myint", "Toyota Axio"],
    ["Yadanar Tun", "Zin Min", "Spouse", 42, "Thin Thin", "Mazda Demio"],
    ["Kyaw Zin Oo", "May Hnin", "Spouse", 33, "Soe Thet", "Toyota Probox"],
    ["Wai Wai Aung", "Khin Hla", "Mother", 61, "Su Su Lwin", "Honda Insight"],
    ["Thant Zin", "Thant Htet", "Son", 19, "Wai Yan", "Toyota Prius"],
    ["Hnin Pwint", "Hnin Wut Yee", "Sister", 25, "Nilar Tun", "Suzuki Ertiga"],
    ["Lin Htet Wai", "Moe Pwint", "Spouse", 34, "Tun Min", "Mitsubishi RVR"],
    ["May Thet Htar", "Zaw Min", "Father", 65, "Yu Mon", "Toyota Belta"],
    ["Sithu Aung", "Myat Noe", "Daughter", 11, "San Hla", "Honda Freed"],
    ["Phyu Sin", "Nyi Lin", "Spouse", 40, "Aung Thu", "Nissan March"],
    ["Ye Yint Naung", "Ye Ko", "Brother", 26, "Win Myint", "Toyota Harrier"],
    ["Khaing Zar Win", "Myo Thant", "Spouse", 45, "Mya Nwe", "Honda CR-V"],
  ];

  const technicians = [
    "Than Zaw", "Kyaw Kyaw", "Toe Htet", "Saw Eh Moo", "Hla Oo",
    "Myint Tun", "Bo Bo", "Sai Min", "Aung Gyi", "Nyi Nyi",
    "Moe Kyaw", "Lwin Oo", "Soe Naing", "Ye Htet", "Nyan Lin",
    "Wunna Soe", "Pyae Phyo", "Kyaw San", "Myo Win", "Thura Zaw",
  ];

  // Specialty, resident report, work instruction, common equipment, inspection.
  const services = [
    ["Plumbing", "Water drips under the kitchen sink.", "Reseal the sink trap", "Booster pump", "Check discharge pressure"],
    ["Electrical", "The hallway light flickers.", "Check the LED driver", "Emergency lights", "Test battery backup"],
    ["HVAC", "The bedroom air conditioner leaks.", "Flush the condensate drain", "Lobby AC", "Clean return filters"],
    ["Plumbing", "The shower drains slowly.", "Clear the floor trap", "Drain stack", "Inspect cleanout covers"],
    ["Electrical", "The doorbell has stopped working.", "Test the bell transformer", "Intercom", "Test reception call"],
    ["HVAC", "The living room stays warm.", "Check cooling performance", "Ventilation fan", "Inspect fan bearings"],
    ["Plumbing", "The toilet cistern runs continuously.", "Adjust the float valve", "Water tank", "Check float switch"],
    ["Electrical", "The balcony lamp is out.", "Replace the outdoor lamp", "Stair lighting", "Check motion sensors"],
    ["HVAC", "The exhaust fan rattles.", "Secure the fan housing", "Exhaust duct", "Inspect grille and airflow"],
    ["Plumbing", "Water pressure drops in the morning.", "Test the inlet regulator", "Supply riser", "Check isolation valve"],
  ];

  const deliveries = [
    ["Royal Express", "Document envelope"], ["GrabFood", "Lunch order"],
    ["City Mall Online", "Groceries"], ["Marathon Myanmar", "Clothing parcel"],
    ["Shop.com.mm", "Kitchen supplies"],
  ];

  const concerns = [
    ["Lift queue", "The morning lift queue blocks the lobby.", "Please stagger contractor lift access."],
    ["Wet entrance", "Rainwater collects beside the entrance.", "Please extend the non-slip mat."],
    ["Parking signs", "The basement exit arrow is difficult to see.", "Reflective arrows would help drivers."],
    ["Recycling", "The paper bin fills up before collection.", "Please add a weekend collection."],
    ["Noise", "Drilling continued after the posted work hours.", "Please remind contractors about quiet hours."],
  ];


  const roles = baseRoles.map(role => role.name).concat(list("Security Supervisor|Gate Officer|Parking Officer|Parking Supervisor|Concierge|Receptionist|Accountant|Cashier|Billing Officer|Facility Manager|Service Coordinator|Housekeeping Lead|Maintenance Lead|Site Engineer|Document Controller|Auditor"));
  const staffTypes = list("Manager|Administrator|Operations Manager|Security Guard|Security Supervisor|Security|Parking|Parking Supervisor|Concierge|Front Desk|Accountant|Cashier|Billing Clerk|Facilities Officer|Dispatcher|Cleaning Staff|Maintenance Supervisor|Technician|Records Officer|Auditor");
  const methods = list("KBZPay|AYA Pay|KBZ Bank|Cash|AYA Bank|Wave Money|CB Pay|CB Bank|Yoma Bank|UAB Pay|UAB Bank|MAB Bank|AGD Bank|A Bank|OnePay|MPU Card|Visa|Mastercard|MMQR|Mobile Banking");
  const lookups = {
    residentType: list("Owner|Tenant|Co-owner|Owner Occupier|Joint Tenant|Corporate Tenant|Long-term Tenant|Short-term Tenant|Family Occupant|Authorized Occupant|Company Guest|Leaseholder|Staff Resident|Subtenant|Serviced Apartment Guest|Caretaker|Resident Manager|Dependent|Visiting Relative|Company Leaseholder"),
    documentType: list("Resident Form|Contract|Rules & Regulations|Financial Report|Lease Agreement|Move-in Checklist|Move-out Checklist|Parking Permit|Vehicle Registration|Maintenance Report|Lift Certificate|Fire Safety Inspection|Service Agreement|Insurance Policy|Meeting Minutes|Payment Receipt|Utility Statement|Handover Form|Visitor Authorization|Renovation Permit"),
    paymentType: list("Cash|Bank Transfer|Mobile Wallet|Debit Card|Credit Card|QR Payment|Cheque|Standing Order|Direct Debit|Bank Draft|Cash Deposit|Online Banking|Mobile Banking|POS Payment|Payment Link|Payroll Deduction|Account Credit|Deposit Offset|Installment|Corporate Settlement"),
    utilityBillType: list("Electricity|Water|Generator Power|Gas|Hot Water|Cooling|Internet|Cable TV|Waste Collection|Sewerage|EV Charging|Common Lighting|Water Pumping|Lift Power|Solar Credit|Backup Battery|Filtered Water|Irrigation|Air Conditioning|Meter Rental"),
    requestType: list("Plumbing|Electrical|HVAC|Cleaning|Lift|Carpentry|Pest Control|Water Supply|Generator|Access Card|Intercom|Internet|Painting|Drainage|Waste Collection|Fire Safety|Parking|Security|Landscaping|VIP-Visitor"),
  };
  const amenities = list("Fitness Studio|Lap Pool|Boardroom|Barbecue Terrace|Function Hall|Yoga Studio|Reading Room|Table Tennis Room|Children's Playroom|Garden Pavilion|Shared Office|Music Room|Badminton Court|Tea Lounge|Study Room|Cinema Room|Community Kitchen|Games Room|Roof Garden|Family Pool");
  const annexes = list("Clubhouse|Pool House|North Gatehouse|South Gatehouse|Visitor Reception|Parking Building|Service Workshop|Generator House|Water Treatment Plant|Pump House|Refuse Station|Management Office|Maintenance Store|Delivery Pavilion|Community Hall|Garden Pavilion|Fire Control Room|Staff Quarters");
  const settings = {
    [marker]: { version: 1, full },
    "condo-info": { condoName: "MAX Residence", officeHours: "08:30 - 18:00", address: "Kabar Aye Pagoda Road, Yangon" },
    "company-profile": { companyName: "Ayer Apex", address: "Yangon, Myanmar", email: "office@example.invalid" },
    "currency-tax": { currencyCode: "MMK", currencySymbol: "Ks", symbolPosition: "after", taxName: "Commercial Tax", taxRate: 0 },
    "notification-settings": { invoiceIssued: false, paymentReceived: false, paymentReminder: false, reminderDays: 3, defaultChannel: "Email" },
    "office-hours": { open: "08:30", close: "18:00" }, "time-zone": "Asia/Yangon",
    "parking-policy": { monthlyFee: 45000 }, "guest-parking": { freeHours: 3 },
    "billing-cycle": { dueDay: 10 }, "maintenance-rate": { perSquareFoot: 100 },
    "electricity-rate": { perKWh: 250 }, "late-fee-policy": { daily: 1000 },
    "ev-rate": { perKWh: 500 }, "quiet-hours": { start: "22:00", end: "07:00" },
    "booking-policy": { advanceDays: 30 }, "visitor-policy": { requireApproval: true },
    "delivery-policy": { gate: "Main Gate" }, "move-policy": { noticeDays: 7 },
    "emergency-contact": { desk: "Main Gate", extension: "101" },
  };

  const planName = "max-residence-towers-plan.glb";
  const plan = await readFile("public/condo/" + planName);
  assert.equal(plan.toString("ascii", 0, 4), "glTF");
  const homes = JSON.parse(plan.toString("utf8", 20, 20 + plan.readUInt32LE(12))).nodes
    .map(node => node.extras).filter(home => home?.unitNumber);
  assert.equal(homes.length, 434);
  assert.equal(new Set(homes.map(h => h.unitNumber)).size, 434);
  assert.equal(homes.filter(h => h.upperLevel === 25).length, 4);
  // Ten distinct layouts and floors in each tower. Duplexes have one unit record.
  const sample = ["A", "B"].flatMap(tower => [4,6,8,10,12,14,16,18,20,24].map((level, i) =>
    homes.filter(h => h.tower === tower && h.level === level)[[0,1,2,3,4,5,6,9,10,0][i]]));
  assert.equal(new Set(sample.map(h => h.architectLayout)).size, count);
  const counterKeys = list("REQ|WO|NOT|RES|STAFF|FAM|DOC|USR|APT|INV|MOV|VEH|VIS|EXP|CMP|DEL|BKG|PASS|SLOT|TECH");
  // Door provisioning is a live integration queue. Never enqueue demo credentials.
  const allModels = Prisma.dmmf.datamodel.models.map(m => m.name[0].toLowerCase() + m.name.slice(1));
  const models = allModels.filter(key => key !== "residentDoorCredential");
  const expected = Object.fromEntries(models.map(key => [key, count]));
  expected.parkingArrival = Math.floor(count / 4);
  expected.vipVisitor = expected.visitorImageImport = count - expected.parkingArrival;
  async function assertEmpty(db) {
    for (const key of allModels) {
      // The independent VIP migration initializes this counter even on an empty database.
      const filter = key === "counter" ? { where: { NOT: { key: "VIP_VISIT", value: 0 } } } : {};
      assert.equal(await db[key].count(filter), 0, "Existing non-demo data in " + key);
    }
  }
  if (full) Object.assign(expected, { building: 2, floor: 44, unit: 434, unitType: 32 });

  async function verify(tx, existing = false) {
    const counts = {};
    for (const key of models) {
      counts[key] = await tx[key].count();
      // Sign-ins add logs and a counter. Verify the original unique keys on reruns.
      let seededCount = counts[key];
      if (existing && key === "counter") seededCount = await tx.counter.count({ where: { key: { in: counterKeys } } });
      if (existing && key === "accessLog") {
        const codes = Array.from({ length: count }, (_, i) => "MAX-LOG-" + number(i));
        seededCount = await tx.accessLog.count({ where: { code: { in: codes } } });
      }
      assert.equal(seededCount, expected[key], "Unexpected count in " + key);
    }
    const invoices = await tx.invoice.findMany({ include: { resident: true, payments: true, items: true } });
    const fees = new Map((await tx.maintenanceFee.findMany()).map(f => ["maintenanceFee:" + f.id, f]));
    for (const inv of invoices) {
      const fee = fees.get(inv.items[0].sourceKey);
      assert.equal(inv.unitId, inv.resident.unitId);
      assert.equal(fee.unitId, inv.unitId);
      assert.equal(inv.residentId, inv.payments[0].residentId);
      for (const amount of [fee.amount, inv.items[0].unitPrice, inv.payments[0].amount]) assert(inv.amount.equals(amount));
    }
    for (const task of await tx.workOrder.findMany({ include: { assignees: true, vip: true, parking: true } })) {
      assert.equal(task.staffId, task.assignees[0].staffId);
      if (task.category === "Parking") assert(task.parking?.plateNumber);
      else assert.equal(task.vip.staffId, task.staffId);
    }
    for (const vehicle of await tx.vehicle.findMany({ include: { slot: true } })) assert.equal(vehicle.unitId, vehicle.slot.unitId);
    return counts;
  }

  async function seed(tx, passwordHash) {
    if (await tx.setting.findUnique({ where: { key: marker } })) {
      console.log("Already seeded. Checking counts and relationships without writing.");
      return verify(tx, true);
    }
    await assertEmpty(tx);
    await tx.counter.deleteMany({ where: { key: "VIP_VISIT", value: 0 } });
    // Parking arrivals first appear after the first work order, but must be inserted before it.
    const batches = new Map([["parkingArrival", []]]);
    function push(table, row) {
      if (!batches.has(table)) batches.set(table, []);
      batches.get(table).push(row);
      return row.id;
    }
    function row(table, prefix, i, data) {
      return push(table, { id: randomUUID(), code: "MAX-" + prefix + "-" + number(i), ...data });
    }
    for (const [key, value] of Object.entries(settings)) push("setting", { key, value });
    for (const key of counterKeys) {
      push("counter", { key, value: count });
    }
    const refs = {};
    for (const [table, names] of Object.entries(lookups)) {
      refs[table] = names.map((name, i) => row(table, table.toUpperCase(), i, {
        name, ...(table === "utilityBillType" ? {
          unit: ["kWh","m3","kWh","m3","m3","hour","month","month","month","month","kWh","kWh","kWh","kWh","kWh","kWh","litre","m3","hour","month"][i],
          rate: [250,850,950,2000,1400,1800,45000,20000,5000,3500,500,250,250,250,150,600,20,700,1200,2500][i],
        } : {}),
        ...(table === "requestType" && i >= 16 ? { category: "Service" } : {}),
      }));
    }
    const methodIds = methods.map((name, i) => row("paymentMethod", "METHOD", i, {
      name, type: i === 3 ? "Cash" : [0,1,5,6,9,14].includes(i) ? "Mobile Wallet" :
        ["Debit Card","Credit Card","Credit Card","QR Payment","Mobile Banking"][i-15] ?? "Bank Transfer",
    }));
    const roleIds = roles.map((name, i) => row("role", "ROLE", i, { name,
      permissions: i < 3 ? baseRoles[i].permissions :
        i >= 10 && i <= 12 ? ["billing","reports"] : i === 19 ? ["reports"] :
        ["visitors","maintenance","parking","amenities","documents"],
    }));
    const typeIds = staffTypes.map((name,i) => row("staffType", "STAFFTYPE", i, { name }));

    const modelFileId = push("storedFile", { id: randomUUID(), name: planName, mimeType: "model/gltf-binary", size: plan.length, data: plan });
    const previews = [];
    const photos = list("lobby.jpg|courtyard.jpg|hero.jpg|residential-pool.webp|residential-courtyard.webp|residential-lobby.webp|residential-towers-monsoon.webp|hospitality/facility-gym.webp|hospitality/facility-reservations.webp|hospitality/office-tenancy.webp|hospitality/property-units.webp|hospitality/serviced-accommodation.webp|hospitality/customer-services.webp|hospitality/maintenance-housekeeping.webp");
    // Reuse project photos as preview assets. These are not live camera images.
    for (let i = 0; i < 19; i++) {
      const file = photos[i % photos.length];
      const data = await readFile("public/condo/" + file);
      previews.push(push("storedFile", { id: randomUUID(), name: number(i) + "-" + file.split("/").pop(),
        mimeType: file.endsWith(".jpg") ? "image/jpeg" : "image/webp", size: data.length, data }));
    }
    const buildings = ["Tower A", "Tower B", ...(full ? [] : annexes)];
    const buildingIds = buildings.map((name, i) => row("building", "BLD", i, {
      name, address: "Kabar Aye Pagoda Road, Yangon", constructionYear: 2024,
      ...(i < 2 ? { code: i ? "MAX-B" : "MAX-A", modelFileId, floorHeight: 3.2, color: i ? "teal" : "blue" } : {}),
    }));
    const unitIds = new Map(), layouts = new Map();
    for (const [idx, tower] of ["A","B"].entries()) {
      const buildingId = buildingIds[idx];
      for (let level = 4; level <= 25; level++) {
        const selected = (full ? homes : sample).filter(h => h.tower === tower && h.level === level);
        if (!full && !selected.length) continue;
        const floorId = row("floor", tower, level-1, { buildingId, name: "Floor " + level, level });
        for (const h of selected) {
          const bedrooms = h.upperLevel ? 4 : /^T[AB]-2/.test(h.architectLayout) ? 2 : 3;
          const size = Math.round(h.totalAreaM2 * 10.76391041671);
          assert(size > 0);
          if (!layouts.has(h.architectLayout)) layouts.set(h.architectLayout,
            row("unitType", "T", layouts.size, { name: h.architectLayout, size, rooms: bedrooms + 1 }));
          const id = row("unit", "U", unitIds.size, {
            unitNumber: h.unitNumber, buildingId, floorId, unitTypeId: layouts.get(h.architectLayout),
            size, bedrooms, bathrooms: bedrooms + 1, status: sample.includes(h) ? "Occupied" : "Available",
            monthlyFee: Math.round(size / 10) * 1000,
          });
          unitIds.set(h.unitNumber, id);
        }
      }
    }
    const units = sample.map(h => batches.get("unit").find(u => u.id === unitIds.get(h.unitNumber)));
    const first = new Date(monthOf(at(0)) + "-01T00:00:00+06:30");
    const departments = list("Management|Administration|Operations|Security|Security|Security|Parking|Parking|Front Desk|Front Desk|Finance|Finance|Finance|Facilities|Maintenance|Housekeeping|Maintenance|Engineering|Administration|Audit");
    const userIds = [];
    const staffIds = technicians.map((name, i) => {
      const email = i ? "staff" + number(i) + "@example.invalid" : adminEmail;
      const userId = row("user", "USR", i, { name, email, password: passwordHash, roleId: roleIds[i], lastLogin: at(-1,8,i) });
      userIds.push(userId);
      row("accessLog", "LOG", i, { userName: name, action: "Sign in", timestamp: at(-1,8,i), ipAddress: "192.0.2." + (i+1) });
      const staffId = row("staff", "STAFF", i, { userId, name, email, staffTypeId: typeIds[i], department: departments[i],
        position: staffTypes[i], joinDate: at(-550+i*5), mobilePassword: passwordHash });
      push("staffFcmToken", { staffId, token: "offline-demo-" + randomUUID() });
      row("shift","SHIFT",i,{ staffId, date: at(-1,0), startTime: "08:00", endTime: "17:00", status: "Completed" });
      row("attendance","ATT",i,{ staffId, date: at(-1,0), checkIn: "07:5" + (i%10), checkOut: "17:0" + (i%10) });
      return staffId;
    });

    for (const [i, unit] of units.entries()) {
      const add = (table, prefix, data) => prefix ? row(table, prefix, i, data) : push(table, data);
      const n = number(i);
      const [name, relative, relation, age, visitorName] = households[i];
      const {id: unitId, monthlyFee, unitNumber, buildingId} = unit;
      const tower = i < 10 ? "Tower A" : "Tower B";
      const moveInDate = at(-380 + i * 12);
      const residentId = add("resident", "RES", {
        name, unitId, residentTypeId: refs.residentType[i%3 === 1 ? 1 : 0], moveInDate,
        email: "home" + n + "@example.invalid", createdAt: moveInDate, appPassword: passwordHash,
        phone: "+95 9 000 000 1" + n,
      });
      const documentTypeId = refs.documentType[0];
      add("familyMember", "FAM", { residentId, name: relative, relation, age });
      add("moveRequest", "MOVE", { unitId, residentName: name, type: "Move In", date: moveInDate,
        status: "Completed", remark: "Lift reserved and keys collected", createdAt: at(-387 + i * 12) });
      add("document", "DOC", { documentTypeId, name: "Move-in form - " + unit.unitNumber,
        date: moveInDate, remark: "Occupant: " + name });


      // Prior service charge, actual settlement date, and a separate late charge.
      const issueDate = new Date(+first - 24 * day + 9 * 3600000);
      const dueDate = new Date(+issueDate + 10 * day);
      const daysLate = 1 + i % 8;
      const date = new Date(+dueDate + daysLate * day);
      const feeId = add("maintenanceFee","FEE",{ unitId, amount: monthlyFee, month: monthOf(issueDate),
        dueDate, status: "Paid", createdAt: issueDate });
      const invoiceId = add("invoice","INV",{ unitId, residentId, issueDate, dueDate, amount: monthlyFee,
        createdAt: issueDate, status: "Paid" });
      push("invoiceItem",{ invoiceId, sourceKey: "maintenanceFee:" + feeId, quantity: 1, unitPrice: monthlyFee,
        description: "Maintenance fee - " + monthOf(issueDate) + " - " + unitNumber });
      add("lateFee","LATE",{ invoiceId, amount: daysLate * 1000, daysLate, createdAt: date, status: "Unpaid" });
      const paymentId = add("payment","PAY",{ invoiceId, residentId, amount: monthlyFee, paymentMethodId: methodIds[i%6],
        reference: "MAX-" + monthOf(date) + "-" + n, status: "Completed", date, createdAt: date, fromMobile: i%6 < 2 });
      const reading = 125 + i * 47 % 260;
      const utilityId = add("utilityBill","ELEC",{ unitId, typeId: refs.utilityBillType[0], month: monthOf(first),
        reading, amount: reading * 250, dueDate: at(7) });
      push("demoPaymentSession", { residentId, unitId, kind: "utility-bill", billId: utilityId, amount: reading*250,
        tokenHash: randomBytes(32).toString("hex"), status: "Cancelled", createdAt: at(-1,10), expiresAt: at(-1,11) });
      add("refund","REF",{ unitId, residentId, amount: 50000, date: at(-30-i), reason: "Return of lift protection deposit for " + unitNumber,
        status: i < 4 ? "Pending" : "Approved" });
      const [category, , , equipment, inspection] = services[i%10];
      const vendor = { Plumbing: "Inya Pump Services", Electrical: "Golden City Electrical", HVAC: "Yangon Air Care" }[category];
      const expense = (60 + i * 7) * 1000;
      add("expense","EXP",{ category, vendor, amount: expense, description: tower + " - " + equipment + " service",
        date: at(i-29), status: "Approved" });
      add("financialReport","RPT",{ name: unitNumber + " service charge statement", type: "Monthly",
        periodStart: issueDate, periodEnd: date, generatedBy: technicians[10], date, status: "Draft",
        summary: { currency: "MMK", unitNumber, invoiceId, billed: monthlyFee, received: monthlyFee, lateFee: daysLate * 1000 } });

      const plateNumber = "YGN 5Q-74" + n;
      const slotId = add("parkingSlot","B1",{ unitId, zone: tower + " Basement 1", monthlyFee: 45000, status: "Occupied" });
      const model = i%5 === 0 ? "BYD Dolphin" : households[i][5];
      const vehicleId = add("vehicle","CAR",{ unitId, slotId, ownerName: name, model, plateNumber });
      add("parkingFee","PARK",{ vehicleId, slotId, amount: 45000, date: first });
      // Five charging sessions per EV. Vehicle numbers match the four EV registrations.
      const energy = 12 + (i*7)%24;
      push("evChargingBill",{ chargingNo: "MAX-EV-" + n, resident: true, vehicleNo: "YGN 5Q-74" + number(i%4*5),
        chargerNo: "B1-" + (i%2+1), startTime: at(-i-1,8), endTime: at(-i-1,13), energy,
        amount: energy*500, paymentMethod: ["AYA Pay","Cash","Banking"][i%3], status: "Completed" });

      const visit = -1 - i;
      const purpose = ["Family lunch", "Home tutoring", "Visiting friends", "Furniture inspection"][i % 4];
      const vehicleNo = "YGN 7R-63" + n;
      const guest = { hostUnitId: unitId, visitorName, purpose };
      const passId = add("visitorPass", "PASS", { ...guest, invitedByResidentId: residentId, vehicleNo,
        validFrom: at(visit, 10), validTo: at(visit, 15), status: "Expired", createdAt: at(visit - 1) });
      add("visitorApproval", "APR", { ...guest, requestedAt: at(visit, 10, 5), status: "Approved", createdAt: at(visit, 10, 5) });
      add("visitor", "VIS", { unitId, name: visitorName, purpose, checkIn: at(visit, 10, 10),
        expectedOut: at(visit, 15), checkOut: at(visit, 13, 30), status: "Checked Out", createdAt: at(visit, 10, 10) });
      add("guestParking", "GP", { hostUnitId: unitId, guestName: visitorName, plateNumber: vehicleNo,
        slot: "G-" + (1 + i % 5), arrival: at(visit, 10, 12), departure: at(visit, 13, 25), status: "Departed" });
      const [company, item] = deliveries[i % deliveries.length];
      add("delivery", "DLV", { unitId, recipientName: name, company, item, arrival: at(visit, 12),
        departure: at(visit, 12, 10), status: "Delivered" });
      push("visitorDoorCredential",{ passId, serverOrigin: "https://door.example.invalid", status: "Expired",
        validTo: at(visit,15), vehicleSyncPending: false });
      const kind = ["GYM", "POOL", "MEETING", "BBQ", "EVENT"][i % 5];
      const bookingId = add("amenityBooking", "BOOK", { unitId, residentId, kind, startAt: at(i + 1, 16), endAt: at(i + 1, 17),
        guests: [0, 1, 3, 4, 8][i % 5], status: i % 4 ? "Approved" : "Pending" });


      const title = amenities[i];
      const location = full ? tower + " podium" : buildings[i];
      const capacity = [18,30,10,12,80][i%5];
      add("facility","FAC",{ name: title, location, openingTime: "07:00", closeTime: "20:00", capacity });
      add("amenity","AM",{ title, location, capacity, type: [1,3,9,12,18,19].includes(i) ? "Outdoor" : "Indoor",
        description: title + " for residents and registered guests.", rules: ["Sign in at reception", "Leave the area clean"] });
      add("panorama","VIEW",{ buildingId, unitId, title: tower + " - " + unitNumber, fileId: previews[i%previews.length],
        description: "Demo property preview using a sample photograph, not a 360-degree survey." });

      // The PostgreSQL trigger creates one VipVisitor per VIP-Visitor request.
      // The exact 20/20 table constraint therefore makes every request a VIP event.
      const parking = i % 4 === 3;
      const face = i % 2 === 0;
      const identifier = face ? "MAX-FACE-" + n : vehicleNo;
      const vipIdentityId = add("vipIdentity","VIPID",{ type: face ? "FACE" : "ALPR", identifier, displayName: visitorName });
      const staffIndex = parking ? 6 : [3,4,5][i%3];
      const staffId = staffIds[staffIndex], userId = userIds[staffIndex];
      const status = "Completed", priority = "High";
      const description = parking ? "Parking: " + vehicleNo : "VIP visitor";
      const arrival = at(visit,10,5);
      const requestId = add("maintenanceRequest","REQ",{ unitId, staffId, vipIdentityId, category: "VIP-Visitor",
        categories: ["vip-visitor"], description, priority, status, date: arrival, createdAt: arrival, approvedAt: arrival });
      const fileName = (face ? visitorName : vehicleNo) + "_DEMO_" + n + "_1.jpg";
      const image = { path: "demo://max/visits/" + n + "_1.jpg", fileName };
      const source = parking
        ? { parkingId: add("parkingArrival", "PARK", { plateNumber: vehicleNo, arrivedAt: arrival, createdAt: arrival, ...image }) }
        : { vipId: add("vipVisitor", "VIP", { unitId, staffId, vipIdentityId, description, priority, status, registeredAt: arrival, createdAt: arrival }) };
      if (!parking) push("visitorImageImport", { requestId: source.vipId, ...image });
      const workOrderId = add("workOrder","WO",{ ...source, staffId, category: parking ? "Parking" : "VIP-Visitor",
        task: description, location: parking ? "Parking" : "Condo", department: departments[staffIndex],
        priority, status, createdAt: arrival, date: arrival });
      push("workOrderAssignee",{ workOrderId, staffId });
      const contractor = ["Htet Aung", "Naing Lin", "Ko Khant", "Wai Phyo", "Tin Hla", "Thant Zaw", "Nyi Htet", "Myo Lwin", "Sai Aung", "Soe Tun"][i%10];
      const assignedTo = contractor + " (" + vendor + " - " + tower + ")";
      add("technician","TECH",{ name: assignedTo, specialty: category });
      add("preventiveTask","PM",{ equipment, location: tower, frequency: "Monthly", lastService: at(i-29),
        nextDue: at(i+1), assignedTo, checklist: [inspection,"Record findings"] });
      const [subject, problem, suggestion] = concerns[i % concerns.length];
      add("complaint", "CMP", { unitId, residentId, subject, description: tower + ": " + problem,
        date: at(visit - 1), status: i < 5 ? "Pending" : "Resolved",
        ...(i < 5 ? {} : { response: "The duty manager inspected the area and updated the daily checklist.", respondedAt: at(visit) }) });
      add("feedback", "FB", { unitId, residentId, subject, message: suggestion, date: at(visit, 14) });
      const message = title + " will be inspected on " + at(i+1).toISOString().slice(0,10) + " from 09:00 to 10:00 MMT.";
      add("announcement","NEWS",{ title: title + " inspection", content: message, date: at(-i-1) });
      add("notice","NOTICE",{ title: title + " service hours", content: message, date: at(-i-1), expiresAt: at(i+1,10) });
      add("broadcast","MSG",{ title: title + " reminder", channel: "SMS", message, status: "Draft" });

      // Terminal simulated jobs only. No SMTP, FCM or access controller is contacted.
      const sent = { status: "SENT", attempts: 1, sentAt: arrival, createdAt: arrival };
      push("requestEmailDelivery",{ requestId, userId, ...sent });
      push("bookingEmailDelivery",{ bookingId, userId: userIds[9], ...sent, createdAt: at(0,0), sentAt: at(0,0) });
      push("invoiceEmailDelivery",{ invoiceId, paymentId, userId: userIds[10], ...sent, createdAt: date, sentAt: date });
      const heading = parking ? "Parking arrival" : "New VIP Visitor";
      const body = visitorName + " visiting " + unitNumber + " - " + purpose;
      add("notification","NOT",{ ...source, userId, staffId, title: heading, message: body, createdAt: arrival,
        type: "VIP_REQUEST_ASSIGNED", readAt: at(visit,10,10) });
      push("pushDelivery",{ staffId, title: heading, body, data: { ...source, taskId: workOrderId, type: "VIP_REQUEST_ASSIGNED" }, ...sent });

      const hubId = add("aquaraHub","HUB",{ name: unitNumber + " hub", condoUnitId: unitId, status: "Unpaired" });
      const deviceName = unitNumber + " entrance light";
      const deviceId = add("aquaraDevice","LIGHT",{ hubId, condoUnitId: unitId, name: deviceName, endpointId: 1,
        supportsOnOff: true, available: false, reportedState: false });
      push("aquaraCommandLog",{ hubId, deviceId, residentId, deviceName, command: true, result: "failed",
        errorMessage: "Demo hub is offline", executedAt: at(-1,18,i), completedAt: at(-1,18,i) });
    }
    for (const [table, data] of batches) {
      assert.equal(data.length, expected[table], table);
      const inserted = await tx[table].createMany({ data });
      assert.equal(inserted.count, expected[table], table);
    }
    return verify(tx);
  }

  // Never provision databases or apply migrations during demo seeding.
  const db = new PrismaClient({ datasourceUrl: url.href });
  try {
    const seeded = await db.setting.findUnique({ where: { key: marker } });
    const email = seeded
      ? (await db.user.findUniqueOrThrow({ where: { code: "MAX-USR-01" }, select: { email: true } })).email
      : adminEmail;
    if (seeded) {
      assert.equal(seeded.value?.full, full, "Existing seed uses a different floor plan. Use the original seed mode.");
    } else {
      await assertEmpty(db);
      await mkdir(".local", { recursive: true });
      try {
        await writeFile(credentials, email + "\n" + randomBytes(18).toString("hex") + "\n", { flag: "wx", mode: 0o600 });
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
    }
    const [login, password] = (await readFile(credentials, "utf8")).trim().split(/\r?\n/);
    assert(login === email && password && (seeded || password.length >= 16), "Check the demo credentials file");
    const hash = seeded ? null : await bcrypt.hash(password, 10);
    const counts = await db.$transaction(tx => seed(tx, hash), { isolationLevel: "Serializable", timeout: 120000 });
    const account = await db.user.findUniqueOrThrow({ where: { email } });
    assert(await bcrypt.compare(password, account.password), "Demo login file does not match the seeded admin");
    console.table(counts);
    console.log(dbName, "-", models.length, "tables,", Object.values(counts).reduce((a,b) => a+b,0), "rows");
    console.log("Local demo login:", credentials);
  } finally {
    await db.$disconnect();
  }
}
