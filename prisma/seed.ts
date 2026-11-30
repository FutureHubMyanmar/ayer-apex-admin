/**
 * Seeds the reference data and comprehensive demo data for Sky Haven Admin.
 *
 *   npx prisma db seed                 # seeds reference & demo data
 *   SEED_FORCE=1 npx prisma db seed    # wipes existing records and reseeds fresh demo data
 *
 * Admin credentials: admin@skyhaven.com / password123
 */
import { PrismaClient, Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import dayjs from "dayjs";

const prisma = new PrismaClient();

async function code(prefix: string, db: Prisma.TransactionClient = prisma) {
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
    if (await db.building.count()) return false;
    const unitType = await db.unitType.findUniqueOrThrow({ where: { name: "1 Bedroom" } });
    const counter = await db.counter.upsert({
      where: { key: "UNT" },
      create: { key: "UNT", value: totalUnits },
      update: { value: { increment: totalUnits } },
    });
    let nextUnitCode = counter.value - totalUnits;
    const units: Prisma.UnitCreateManyInput[] = [];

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

  if (created) console.log(`Seeded Tower A and Tower B with ${totalUnits} available units.`);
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

  const defaults: Record<string, Prisma.InputJsonValue> = {
    "company-profile": { companyName: "Futurehub Myanmar", phone: "+95 9 123 456 789", email: "info@futurehub.com.mm", address: "Kabar Aye Pagoda Road, Yangon" },
    "condo-info": { condoName: "Sky Haven", officeHours: "08:30 - 18:00", hotline: "+95 9 777 000 111" },
    "currency-tax": { currencyCode: "USD", currencySymbol: "$", symbolPosition: "before", taxName: "Commercial Tax", taxRate: 0 },
    "notification-settings": { invoiceIssued: true, paymentReceived: true, paymentReminder: true, reminderDays: 3, defaultChannel: "SMS" },
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }
}

async function cleanDemoData() {
  console.log("Cleaning existing demo data...");
  const deleteInOrder = [
    "attendance", "shift", "staff",
    "feedback", "broadcast", "notice", "announcement",
    "amenityBooking", "amenity",
    "delivery", "visitorApproval", "visitorPass", "visitor",
    "parkingFee", "guestParking", "vehicle", "parkingSlot",
    "complaint", "preventiveTask", "workOrder", "maintenanceRequest", "technician",
    "refund", "lateFee", "payment", "invoiceItem", "invoice", "utilityBill", "maintenanceFee", "expense", "financialReport",
    "document", "moveRequest", "familyMember", "resident",
    "unit", "floor", "building", "facility",
  ];
  for (const model of deleteInOrder) {
    if ((prisma as any)[model]) {
      await (prisma as any)[model].deleteMany({});
    }
  }
  await prisma.counter.deleteMany({});
  console.log("Cleaned all demo tables.");
}

async function seedResidents(
  db: Prisma.TransactionClient,
  unitsMap: ReadonlyMap<string, { id: string; status: string }>,
  requireAvailableUnits = false,
) {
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

  const residentsMap = new Map<string, Awaited<ReturnType<typeof db.resident.create>>>();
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

async function seedMoveRequests(db: Prisma.TransactionClient, unitsMap: ReadonlyMap<string, { id: string }>) {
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

async function seedStaff(db: Prisma.TransactionClient) {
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
    if (await db.setting.findUnique({ where: { key: marker } })) return;
    const towers = await db.building.findMany({
      orderBy: { name: "asc" },
      select: { name: true, _count: { select: { units: true } } },
    });
    if (towers.length !== 2 || towers[0].name !== "Tower A" || towers[1].name !== "Tower B" ||
        towers.some(tower => tower._count.units !== 200)) return;

    if (!(await db.staff.count())) await seedStaff(db);
    if (!(await db.resident.count())) {
      const units = await db.unit.findMany({ select: { id: true, unitNumber: true, status: true } });
      const unitsMap = new Map(units.map(unit => [unit.unitNumber, unit]));
      const residents = await seedResidents(db, unitsMap, true);
      if (residents.size) {
        const occupiedUnits = [...residents.keys()].map(number => unitsMap.get(number)!.id);
        await db.unit.updateMany({ where: { id: { in: occupiedUnits } }, data: { status: "Occupied" } });
        if (!(await db.moveRequest.count())) await seedMoveRequests(db, unitsMap);
      }
    }
    await db.setting.create({ data: { key: marker, value: true } });
  }, { isolationLevel: "Serializable", timeout: 60000 });
}

async function seedDemo() {
  console.log("Seeding comprehensive demo data...");

  // Lookup references
  const [studio, oneBed, twoBed, threeBed, penthouse] = await Promise.all(
    ["Studio", "1 Bedroom", "2 Bedroom", "3 Bedroom", "Penthouse"].map((name) =>
      prisma.unitType.findUniqueOrThrow({ where: { name } })
    )
  );
  const kbzBank = await prisma.paymentMethod.findFirst({ where: { name: "KBZ Bank" } });
  const kbzPay = await prisma.paymentMethod.findFirst({ where: { name: "KBZPay" } });
  const cash = await prisma.paymentMethod.findFirst({ where: { name: "Cash" } });
  const elecUbt = await prisma.utilityBillType.findFirst({ where: { name: "Electricity" } });
  const waterUbt = await prisma.utilityBillType.findFirst({ where: { name: "Water" } });

  // 1. Facilities
  console.log("Creating facilities...");
  await prisma.facility.createMany({
    data: [
      { code: await code("FAC"), name: "Infinity Swimming Pool", location: "5th Floor Sky Deck", openingTime: "06:00", closeTime: "21:00", capacity: 35, remark: "Cleaned daily from 05:00 to 06:00", color: "blue", status: "Open" },
      { code: await code("FAC"), name: "Sky Fitness Center & Gym", location: "5th Floor", openingTime: "06:00", closeTime: "22:00", capacity: 40, remark: "State of the art cardio and strength equipment", color: "teal", status: "Open" },
      { code: await code("FAC"), name: "Executive Meeting Room", location: "Ground Floor Lobby", openingTime: "08:00", closeTime: "20:00", capacity: 16, remark: "High-definition projector and conference mic", color: "violet", status: "Open" },
      { code: await code("FAC"), name: "Grand Function & Event Hall", location: "2nd Floor Clubhouse", openingTime: "09:00", closeTime: "22:00", capacity: 100, remark: "Available for resident private celebrations", color: "orange", status: "Open" },
      { code: await code("FAC"), name: "Rooftop BBQ & Sky Lounge", location: "Rooftop Terrace", openingTime: "17:00", closeTime: "23:00", capacity: 50, remark: "Stunning 360-degree Yangon skyline view", color: "cyan", status: "Open" },
    ],
  });

  // 2. Amenities
  console.log("Creating amenities...");
  await prisma.amenity.createMany({
    data: [
      { code: await code("AM"), title: "Sky Fitness Center", description: "Fully equipped gym with professional weights and treadmills", location: "5th Floor", type: "Indoor", capacity: 40, schedule: "06:00 - 22:00", icon: "barbell", color: "teal", rules: ["Sport shoes required", "Wipe equipment after use"] },
      { code: await code("AM"), title: "Infinity Swimming Pool", description: "Temperature controlled lap pool with sun loungers", location: "5th Floor Sky Deck", type: "Outdoor", capacity: 35, schedule: "06:00 - 21:00", icon: "pool", color: "blue", rules: ["Appropriate swimwear mandatory", "No diving"] },
      { code: await code("AM"), title: "Executive Meeting Room", description: "Soundproof conference room with video conferencing equipment", location: "Ground Floor", type: "Indoor", capacity: 16, schedule: "08:00 - 20:00", icon: "users", color: "violet", rules: ["Reservation required 24 hours prior"] },
      { code: await code("AM"), title: "Grand Event Hall", description: "Spacious banquet hall for private events and parties", location: "Clubhouse 2nd Floor", type: "Indoor", capacity: 100, schedule: "09:00 - 22:00", icon: "building", color: "orange", rules: ["No loud music after 22:00", "Security deposit required"] },
    ],
  });

  // 3. Buildings & Floors & Units
  console.log("Creating buildings, floors, and units...");
  const bldA = await prisma.building.create({
    data: {
      code: await code("BLD"),
      name: "Tower C - Sapphire",
      address: "No. 45, Kabar Aye Pagoda Road, Bahan, Yangon",
      manager: "Daw Thinzar Nwe",
      constructionYear: 2023,
      status: "Active",
      color: "blue",
      layoutCols: 6,
      layoutRows: 4,
      floorHeight: 3,
    },
  });

  const bldB = await prisma.building.create({
    data: {
      code: await code("BLD"),
      name: "Tower D - Ruby",
      address: "No. 45, Kabar Aye Pagoda Road, Bahan, Yangon",
      manager: "U Min Thu",
      constructionYear: 2024,
      status: "Active",
      color: "violet",
      layoutCols: 6,
      layoutRows: 4,
      floorHeight: 3,
    },
  });

  // Tower C Floors
  const aF1 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldA.id, name: "1st Floor - Garden Suites", level: 1, type: "Residential" } });
  const aF2 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldA.id, name: "2nd Floor - Residential", level: 2, type: "Residential" } });
  const aF3 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldA.id, name: "3rd Floor - Premium Suites", level: 3, type: "Premium" } });
  const aF4 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldA.id, name: "4th Floor - Penthouse Skydeck", level: 4, type: "Premium" } });

  // Tower D Floors
  const bF1 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldB.id, name: "1st Floor - Residential", level: 1, type: "Residential" } });
  const bF2 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldB.id, name: "2nd Floor - Residential", level: 2, type: "Residential" } });
  const bF3 = await prisma.floor.create({ data: { code: await code("FL"), buildingId: bldB.id, name: "3rd Floor - Sky Suites", level: 3, type: "Premium" } });

  type UnitDef = {
    unitNumber: string;
    buildingId: string;
    floorId: string;
    unitTypeId: string;
    bedrooms: number;
    bathrooms: number;
    size: number;
    monthlyFee: number;
    layoutX: number;
    layoutY: number;
    status: string;
  };

  const unitDefs: UnitDef[] = [
    // Tower C - Floor 1
    { unitNumber: "A-101", buildingId: bldA.id, floorId: aF1.id, unitTypeId: studio.id, bedrooms: 1, bathrooms: 1, size: 450, monthlyFee: 1200, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-102", buildingId: bldA.id, floorId: aF1.id, unitTypeId: oneBed.id, bedrooms: 1, bathrooms: 1, size: 750, monthlyFee: 1800, layoutX: 2, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-103", buildingId: bldA.id, floorId: aF1.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 4, layoutY: 0, status: "Occupied" },

    // Tower C - Floor 2
    { unitNumber: "A-201", buildingId: bldA.id, floorId: aF2.id, unitTypeId: oneBed.id, bedrooms: 1, bathrooms: 1, size: 750, monthlyFee: 1800, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-202", buildingId: bldA.id, floorId: aF2.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 2, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-203", buildingId: bldA.id, floorId: aF2.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 4, layoutY: 0, status: "Maintenance" },
    { unitNumber: "A-204", buildingId: bldA.id, floorId: aF2.id, unitTypeId: threeBed.id, bedrooms: 3, bathrooms: 2, size: 1500, monthlyFee: 3200, layoutX: 0, layoutY: 2, status: "Occupied" },

    // Tower C - Floor 3
    { unitNumber: "A-301", buildingId: bldA.id, floorId: aF3.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-302", buildingId: bldA.id, floorId: aF3.id, unitTypeId: threeBed.id, bedrooms: 3, bathrooms: 2, size: 1500, monthlyFee: 3200, layoutX: 2, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-303", buildingId: bldA.id, floorId: aF3.id, unitTypeId: threeBed.id, bedrooms: 3, bathrooms: 2, size: 1500, monthlyFee: 3200, layoutX: 4, layoutY: 0, status: "Occupied" },

    // Tower C - Floor 4
    { unitNumber: "A-401", buildingId: bldA.id, floorId: aF4.id, unitTypeId: penthouse.id, bedrooms: 4, bathrooms: 3, size: 2500, monthlyFee: 5000, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "A-402", buildingId: bldA.id, floorId: aF4.id, unitTypeId: penthouse.id, bedrooms: 4, bathrooms: 3, size: 2500, monthlyFee: 5000, layoutX: 3, layoutY: 0, status: "Reserved" },

    // Tower D - Floor 1
    { unitNumber: "B-101", buildingId: bldB.id, floorId: bF1.id, unitTypeId: studio.id, bedrooms: 1, bathrooms: 1, size: 450, monthlyFee: 1200, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "B-102", buildingId: bldB.id, floorId: bF1.id, unitTypeId: oneBed.id, bedrooms: 1, bathrooms: 1, size: 750, monthlyFee: 1800, layoutX: 2, layoutY: 0, status: "Available" },
    { unitNumber: "B-103", buildingId: bldB.id, floorId: bF1.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 4, layoutY: 0, status: "Occupied" },

    // Tower D - Floor 2
    { unitNumber: "B-201", buildingId: bldB.id, floorId: bF2.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "B-202", buildingId: bldB.id, floorId: bF2.id, unitTypeId: twoBed.id, bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500, layoutX: 2, layoutY: 0, status: "Occupied" },
    { unitNumber: "B-203", buildingId: bldB.id, floorId: bF2.id, unitTypeId: threeBed.id, bedrooms: 3, bathrooms: 2, size: 1500, monthlyFee: 3200, layoutX: 4, layoutY: 0, status: "Occupied" },

    // Tower D - Floor 3
    { unitNumber: "B-301", buildingId: bldB.id, floorId: bF3.id, unitTypeId: threeBed.id, bedrooms: 3, bathrooms: 2, size: 1500, monthlyFee: 3200, layoutX: 0, layoutY: 0, status: "Occupied" },
    { unitNumber: "B-302", buildingId: bldB.id, floorId: bF3.id, unitTypeId: penthouse.id, bedrooms: 4, bathrooms: 3, size: 2500, monthlyFee: 5000, layoutX: 3, layoutY: 0, status: "Available" },
  ];

  const unitsMap = new Map<string, any>();
  for (const def of unitDefs) {
    const created = await prisma.unit.create({
      data: {
        code: await code("UNT"),
        unitNumber: def.unitNumber,
        buildingId: def.buildingId,
        floorId: def.floorId,
        unitTypeId: def.unitTypeId,
        bedrooms: def.bedrooms,
        bathrooms: def.bathrooms,
        size: def.size,
        monthlyFee: def.monthlyFee,
        layoutX: def.layoutX,
        layoutY: def.layoutY,
        status: def.status,
      },
    });
    unitsMap.set(def.unitNumber, created);
  }

  const residentsMap = await seedResidents(prisma, unitsMap);
  await seedMoveRequests(prisma, unitsMap);

  // 5. Parking Slots & Vehicles
  console.log("Creating parking slots and vehicles...");
  const pA101 = await prisma.parkingSlot.create({ data: { code: "P-A101", zone: "Basement 1 - Tower C", type: "Resident", status: "Occupied", unitId: unitsMap.get("A-101")?.id, monthlyFee: 50 } });
  const pA102 = await prisma.parkingSlot.create({ data: { code: "P-A102", zone: "Basement 1 - Tower C", type: "Resident", status: "Occupied", unitId: unitsMap.get("A-103")?.id, monthlyFee: 50 } });
  const pA103 = await prisma.parkingSlot.create({ data: { code: "P-A103", zone: "Basement 1 - Tower C", type: "Resident", status: "Occupied", unitId: unitsMap.get("A-202")?.id, monthlyFee: 50 } });
  const pA104 = await prisma.parkingSlot.create({ data: { code: "P-A104", zone: "Basement 1 - Tower C", type: "Resident", status: "Occupied", unitId: unitsMap.get("A-301")?.id, monthlyFee: 50 } });
  const pA105 = await prisma.parkingSlot.create({ data: { code: "P-A105", zone: "Basement 1 - Tower C", type: "Resident", status: "Occupied", unitId: unitsMap.get("A-401")?.id, monthlyFee: 50 } });
  const pA106 = await prisma.parkingSlot.create({ data: { code: "P-A106", zone: "Basement 1 - Tower C", type: "Resident", status: "Available", monthlyFee: 50 } });

  const pB101 = await prisma.parkingSlot.create({ data: { code: "P-B101", zone: "Basement 1 - Tower D", type: "Resident", status: "Occupied", unitId: unitsMap.get("B-103")?.id, monthlyFee: 50 } });
  const pB102 = await prisma.parkingSlot.create({ data: { code: "P-B102", zone: "Basement 1 - Tower D", type: "Resident", status: "Occupied", unitId: unitsMap.get("B-201")?.id, monthlyFee: 50 } });
  const pB103 = await prisma.parkingSlot.create({ data: { code: "P-B103", zone: "Basement 1 - Tower D", type: "Resident", status: "Available", monthlyFee: 50 } });

  const pEV1 = await prisma.parkingSlot.create({ data: { code: "P-EV01", zone: "Ground Floor", type: "EV Charging", status: "Available", monthlyFee: 80 } });
  const pV01 = await prisma.parkingSlot.create({ data: { code: "P-V01", zone: "Visitor Area", type: "Visitor", status: "Occupied", monthlyFee: 0 } });
  const pV02 = await prisma.parkingSlot.create({ data: { code: "P-V02", zone: "Visitor Area", type: "Visitor", status: "Available", monthlyFee: 0 } });

  // Vehicles
  const veh1 = await prisma.vehicle.create({
    data: { code: await code("VR"), ownerName: "U Aung Myint", unitId: unitsMap.get("A-101")?.id, plateNumber: "1A-4567", model: "Toyota Harrier (Black)", slotId: pA101.id, status: "Active" },
  });
  const veh2 = await prisma.vehicle.create({
    data: { code: await code("VR"), ownerName: "U Kyaw Min Htet", unitId: unitsMap.get("A-103")?.id, plateNumber: "2B-8910", model: "Mazda CX-5 (Soul Red)", slotId: pA102.id, status: "Active" },
  });
  const veh3 = await prisma.vehicle.create({
    data: { code: await code("VR"), ownerName: "Dr. Thant Zin Oo", unitId: unitsMap.get("A-202")?.id, plateNumber: "3C-1122", model: "Mercedes Benz C200 (Silver)", slotId: pA103.id, status: "Active" },
  });
  const veh4 = await prisma.vehicle.create({
    data: { code: await code("VR"), ownerName: "U Zaw Lin Naing", unitId: unitsMap.get("A-301")?.id, plateNumber: "5D-9988", model: "Honda Vezel (White)", slotId: pA104.id, status: "Active" },
  });
  const veh5 = await prisma.vehicle.create({
    data: { code: await code("VR"), ownerName: "U Myo Min Thu", unitId: unitsMap.get("A-401")?.id, plateNumber: "7E-3344", model: "BMW X5 (Dark Blue)", slotId: pA105.id, status: "Active" },
  });
  const veh6 = await prisma.vehicle.create({
    data: { code: await code("VR"), ownerName: "U Min Kyaw Thu", unitId: unitsMap.get("B-103")?.id, plateNumber: "9G-7711", model: "Toyota Alphard (Pearl White)", slotId: pB101.id, status: "Active" },
  });

  // Guest Parking
  await prisma.guestParking.create({
    data: {
      code: await code("GP"),
      guestName: "Ko Win Htet",
      hostUnitId: unitsMap.get("A-102")?.id,
      plateNumber: "4D-3456",
      slot: "P-V01",
      arrival: dayjs().subtract(2, "hour").toDate(),
      status: "Active",
    },
  });

  // 6. Technicians & Maintenance
  console.log("Creating technicians and maintenance tickets...");
  const techElec = await prisma.technician.create({
    data: { code: await code("TECH"), name: "U Tun Tun", specialty: "Electrical", phone: "+95 9 421 112 233", status: "Available" },
  });
  const techPlumb = await prisma.technician.create({
    data: { code: await code("TECH"), name: "U Ko Ko", specialty: "Plumbing", phone: "+95 9 795 334 455", status: "Available" },
  });
  const techHvac = await prisma.technician.create({
    data: { code: await code("TECH"), name: "U Myo Zaw", specialty: "HVAC & Aircon", phone: "+95 9 977 556 677", status: "On Job" },
  });
  const techGen = await prisma.technician.create({
    data: { code: await code("TECH"), name: "U Aung San", specialty: "General Maintenance", phone: "+95 9 250 778 899", status: "Available" },
  });

  // Maintenance Requests (Mix of Open, In Progress, Pending, Completed, Urgent/High for dashboard metrics)
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("A-202")?.id,
      technicianId: techHvac.id,
      category: "HVAC",
      description: "Master bedroom inverter AC water dripping heavily onto floor",
      priority: "High",
      status: "In Progress",
      date: dayjs().subtract(2, "day").toDate(),
      createdAt: dayjs().subtract(2, "day").toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("A-102")?.id,
      category: "Plumbing",
      description: "Kitchen basin drainage pipe blocked and water leaking underneath",
      priority: "Medium",
      status: "Pending",
      date: dayjs().subtract(1, "day").toDate(),
      createdAt: dayjs().subtract(1, "day").toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("A-301")?.id,
      technicianId: techElec.id,
      category: "Electrical",
      description: "Corridor emergency light not turning on during circuit switch",
      priority: "Urgent",
      status: "Open",
      date: dayjs().toDate(),
      createdAt: dayjs().toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("B-103")?.id,
      category: "Electrical",
      description: "Bathroom exhaust fan making loud rattling noise",
      priority: "Low",
      status: "Pending",
      date: dayjs().subtract(3, "day").toDate(),
      createdAt: dayjs().subtract(3, "day").toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("A-401")?.id,
      technicianId: techElec.id,
      category: "Electrical",
      description: "Smart digital lock battery indicator flashing low and keypad lagging",
      priority: "Medium",
      status: "In Progress",
      date: dayjs().subtract(1, "day").toDate(),
      createdAt: dayjs().subtract(1, "day").toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("A-302")?.id,
      technicianId: techPlumb.id,
      category: "Plumbing",
      description: "Water pressure fluctuating in rain shower head",
      priority: "Medium",
      status: "Open",
      date: dayjs().toDate(),
      createdAt: dayjs().toDate(),
    },
  });
  // Completed requests from this month & last month
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("A-103")?.id,
      technicianId: techElec.id,
      category: "Electrical",
      description: "Microwave oven dedicated socket spark and trip breaker",
      priority: "High",
      status: "Completed",
      cost: 45,
      date: dayjs().subtract(10, "day").toDate(),
      createdAt: dayjs().subtract(10, "day").toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("B-202")?.id,
      technicianId: techPlumb.id,
      category: "Plumbing",
      description: "Balcony garden faucet seal rubber washer replacement",
      priority: "Low",
      status: "Completed",
      cost: 20,
      date: dayjs().subtract(20, "day").toDate(),
      createdAt: dayjs().subtract(20, "day").toDate(),
    },
  });
  await prisma.maintenanceRequest.create({
    data: {
      code: await code("REQ"),
      unitId: unitsMap.get("B-301")?.id,
      technicianId: techHvac.id,
      category: "HVAC",
      description: "Full seasonal chemical servicing for 3 living room split units",
      priority: "Medium",
      status: "Completed",
      cost: 110,
      date: dayjs().subtract(35, "day").toDate(),
      createdAt: dayjs().subtract(35, "day").toDate(),
    },
  });

  // Work orders
  await prisma.workOrder.create({
    data: {
      code: await code("WO"),
      task: "Inspect and replace Tower C water pressure regulator valve",
      location: "Tower C Basement Pump Room",
      priority: "High",
      technicianId: techPlumb.id,
      status: "In Progress",
      cost: 120,
      date: dayjs().subtract(1, "day").toDate(),
    },
  });
  await prisma.workOrder.create({
    data: {
      code: await code("WO"),
      task: "Fix corridor recessed LED fixtures on 3rd floor Tower D",
      location: "Tower D 3rd Floor Hallway",
      priority: "Medium",
      technicianId: techElec.id,
      status: "Pending",
      cost: 65,
      date: dayjs().toDate(),
    },
  });

  // Preventive Tasks
  await prisma.preventiveTask.create({
    data: {
      code: await code("PM"),
      equipment: "500kVA Cummins Diesel Backup Generator",
      location: "Basement 2 Generator Room",
      frequency: "Monthly",
      nextDue: dayjs().add(12, "day").toDate(),
      lastService: dayjs().subtract(18, "day").toDate(),
      assignedTo: "U Tun Tun",
      checklist: ["Battery voltage check", "Fuel level check (Min 80%)", "Coolant level check", "Run 15-minute idle test"],
      status: "Scheduled",
      notes: "Generator ran smoothly on last test run, oil level optimal.",
    },
  });
  await prisma.preventiveTask.create({
    data: {
      code: await code("PM"),
      equipment: "Otis High-Speed Passenger Elevators (Lift 1-4)",
      location: "Tower C & D Lift Shafts",
      frequency: "Monthly",
      nextDue: dayjs().add(5, "day").toDate(),
      lastService: dayjs().subtract(25, "day").toDate(),
      assignedTo: "Otis Service Engineers",
      checklist: ["Brake lining inspection", "Cable tension check", "Emergency phone line test", "Door sensor calibration"],
      status: "Scheduled",
      notes: "Contracted monthly SLA inspection.",
    },
  });
  await prisma.preventiveTask.create({
    data: {
      code: await code("PM"),
      equipment: "Fire Protection Sprinkler & Alarm System",
      location: "All Floors & Staircases",
      frequency: "Quarterly",
      nextDue: dayjs().add(45, "day").toDate(),
      lastService: dayjs().subtract(45, "day").toDate(),
      assignedTo: "U Aung San",
      checklist: ["Sprinkler control valves", "Fire hose reels pressure test", "Smoke detectors battery check"],
      status: "Scheduled",
    },
  });

  // Complaints
  await prisma.complaint.create({
    data: {
      code: await code("CMP"),
      residentId: residentsMap.get("A-201")?.id,
      unitId: unitsMap.get("A-201")?.id,
      subject: "Balcony late night noise disturbance",
      description: "Loud music playing from adjacent unit past 11:30 PM on weeknights.",
      status: "Pending",
      date: dayjs().subtract(1, "day").toDate(),
    },
  });
  await prisma.complaint.create({
    data: {
      code: await code("CMP"),
      residentId: residentsMap.get("A-103")?.id,
      unitId: unitsMap.get("A-103")?.id,
      subject: "Unidentified vehicle parked in private slot P-A102",
      description: "Guest vehicle parked in reserved slot for over 4 hours without notice.",
      status: "In Progress",
      date: dayjs().toDate(),
    },
  });

  // 7. Visitors (Crucial for Dashboard Table!)
  console.log("Creating visitors & passes & deliveries...");
  const v1 = await prisma.visitor.create({
    data: {
      code: await code("V"),
      name: "Ko Win Htet",
      phone: "+95 9 798 112 233",
      unitId: unitsMap.get("A-102")?.id,
      type: "Guest",
      purpose: "Family visit & lunch",
      idType: "NRC",
      idNumber: "12/LATHA(N)055112",
      checkIn: dayjs().subtract(3, "hour").toDate(),
      status: "Checked In",
    },
  });
  const v2 = await prisma.visitor.create({
    data: {
      code: await code("V"),
      name: "Daw Moe Moe Khine",
      phone: "+95 9 420 334 455",
      unitId: unitsMap.get("A-202")?.id,
      type: "Guest",
      purpose: "Medical consultation & consultation",
      idType: "NRC",
      idNumber: "14/YAKANA(N)044889",
      checkIn: dayjs().subtract(2, "hour").toDate(),
      status: "Checked In",
    },
  });
  const v3 = await prisma.visitor.create({
    data: {
      code: await code("V"),
      name: "Ko Kyaw Zayar",
      phone: "+95 9 965 443 322",
      unitId: unitsMap.get("B-101")?.id,
      type: "Delivery",
      purpose: "Living room sofa set delivery",
      idType: "Driver License",
      idNumber: "B/12345/21",
      checkIn: dayjs().subtract(1, "hour").toDate(),
      status: "Checked In",
    },
  });
  const v4 = await prisma.visitor.create({
    data: {
      code: await code("V"),
      name: "Ko Zin Min",
      phone: "+95 9 254 667 788",
      unitId: unitsMap.get("A-301")?.id,
      type: "Maintenance",
      purpose: "Fiber Internet cable installation",
      idType: "Staff ID",
      idNumber: "MPT-8891",
      checkIn: dayjs().subtract(45, "minute").toDate(),
      status: "Checked In",
    },
  });
  const v5 = await prisma.visitor.create({
    data: {
      code: await code("V"),
      name: "Daw Thida Myint",
      phone: "+95 9 771 223 344",
      unitId: unitsMap.get("A-401")?.id,
      type: "Guest",
      purpose: "Business tea meeting",
      idType: "NRC",
      idNumber: "12/BAHANA(N)011998",
      checkIn: dayjs().subtract(30, "minute").toDate(),
      status: "Checked In",
    },
  });
  // Checked-out visitors
  await prisma.visitor.create({
    data: {
      code: await code("V"),
      name: "Ko Sithu Aung",
      phone: "+95 9 444 888 222",
      unitId: unitsMap.get("A-103")?.id,
      type: "Guest",
      purpose: "Casual visit",
      checkIn: dayjs().subtract(6, "hour").toDate(),
      checkOut: dayjs().subtract(4, "hour").toDate(),
      status: "Checked Out",
    },
  });

  // Visitor Pass
  await prisma.visitorPass.create({
    data: {
      code: await code("VP"),
      visitorName: "U Nyi Nyi",
      phone: "+95 9 988 777 666",
      hostUnitId: unitsMap.get("A-401")?.id,
      vehicleNo: "2B-9090",
      purpose: "Dinner invitation",
      validFrom: dayjs().startOf("day").toDate(),
      validTo: dayjs().endOf("day").toDate(),
      type: "Single Entry",
      status: "Active",
    },
  });

  // Deliveries
  await prisma.delivery.create({
    data: {
      code: await code("DEL"),
      company: "GrabFood",
      driverName: "Ko Aung Gyi",
      phone: "+95 9 799 111 222",
      recipientName: "Daw Su Su Hlaing",
      unitId: unitsMap.get("A-102")?.id,
      item: "Dinner food parcel",
      gate: "Main Gate",
      arrival: dayjs().subtract(20, "minute").toDate(),
      status: "Arrived",
    },
  });
  await prisma.delivery.create({
    data: {
      code: await code("DEL"),
      company: "Royal Express",
      driverName: "Ko Than Zaw",
      phone: "+95 9 420 888 999",
      recipientName: "Dr. Thant Zin Oo",
      unitId: unitsMap.get("A-202")?.id,
      item: "Medical document courier",
      gate: "Main Gate",
      arrival: dayjs().subtract(4, "hour").toDate(),
      departure: dayjs().subtract(3, "hour").add(40, "minute").toDate(),
      status: "Delivered",
    },
  });

  // 8. Amenity Bookings
  console.log("Creating amenity bookings...");
  await prisma.amenityBooking.create({
    data: {
      code: await code("GB"),
      kind: "GYM",
      residentId: residentsMap.get("A-101")?.id,
      unitId: unitsMap.get("A-101")?.id,
      startAt: dayjs().set("hour", 17).set("minute", 0).toDate(),
      endAt: dayjs().set("hour", 18).set("minute", 30).toDate(),
      guests: 0,
      trainer: true,
      note: "Personal trainer session with Coach Min",
      status: "Approved",
    },
  });
  await prisma.amenityBooking.create({
    data: {
      code: await code("MR"),
      kind: "MEETING",
      residentId: residentsMap.get("A-401")?.id,
      unitId: unitsMap.get("A-401")?.id,
      startAt: dayjs().add(1, "day").set("hour", 14).set("minute", 0).toDate(),
      endAt: dayjs().add(1, "day").set("hour", 16).set("minute", 0).toDate(),
      guests: 8,
      room: "Executive Room A",
      note: "Board discussion on quarterly targets",
      status: "Approved",
    },
  });
  await prisma.amenityBooking.create({
    data: {
      code: await code("PB"),
      kind: "POOL",
      residentId: residentsMap.get("A-202")?.id,
      unitId: unitsMap.get("A-202")?.id,
      startAt: dayjs().set("hour", 16).set("minute", 0).toDate(),
      endAt: dayjs().set("hour", 17).set("minute", 30).toDate(),
      guests: 2,
      trainer: false,
      note: "Family swimming hour",
      status: "Approved",
    },
  });

  await seedStaff(prisma);

  // 10. Announcements & Notices & Broadcasts & Feedback
  console.log("Creating announcements & communication...");
  await prisma.announcement.create({
    data: {
      code: await code("ANN"),
      title: "Water Booster Pump Maintenance - Saturday 10:00 AM to 02:00 PM",
      content: "Please be informed that the municipal water booster pumps will undergo scheduled servicing this Saturday. Water supply will be temporarily interrupted between 10:00 AM and 02:00 PM. Please store sufficient water for personal use.",
      priority: "High",
      date: dayjs().toDate(),
      status: "Active",
    },
  });
  await prisma.announcement.create({
    data: {
      code: await code("ANN"),
      title: "Annual Fire Drill and Evacuation Simulation",
      content: "The annual fire safety drill and emergency alarm test will take place on Saturday next week at 09:30 AM. Participation is strongly encouraged for all resident families.",
      priority: "Medium",
      date: dayjs().subtract(3, "day").toDate(),
      status: "Active",
    },
  });
  await prisma.announcement.create({
    data: {
      code: await code("ANN"),
      title: "New Treadmills and Strength Equipment Added to Sky Fitness",
      content: "We are pleased to introduce brand-new NordicTrack commercial treadmills and upgraded kettlebells on the 5th floor fitness gym.",
      priority: "Low",
      date: dayjs().subtract(7, "day").toDate(),
      status: "Active",
    },
  });

  await prisma.notice.create({
    data: {
      code: await code("NT"),
      title: "Infinity Pool Weekly Deep Cleaning Schedule",
      content: "Every Monday from 05:00 to 09:00 AM, the swimming pool is strictly closed for chlorination and deep vacuuming.",
      audience: "All Residents",
      date: dayjs().subtract(10, "day").toDate(),
      status: "Active",
    },
  });
  await prisma.notice.create({
    data: {
      code: await code("NT"),
      title: "Basement Car Park Speed Limit (Strictly 15 km/h)",
      content: "For resident safety, please strictly adhere to the 15 km/h speed limit throughout Basement 1 and Basement 2 parking decks.",
      audience: "All Drivers",
      date: dayjs().subtract(15, "day").toDate(),
      status: "Active",
    },
  });

  await prisma.broadcast.create({
    data: {
      code: await code("BC"),
      title: "October 2026 Maintenance Fees & Invoices Ready",
      message: "Dear Sky Haven Residents, monthly maintenance invoices for October have been generated. Please settle by the 15th to avoid late fees.",
      channel: "SMS",
      audience: "All Residents",
      sentAt: dayjs().startOf("month").toDate(),
      status: "Sent",
    },
  });

  await prisma.feedback.create({
    data: {
      code: await code("FB"),
      residentId: residentsMap.get("A-101")?.id,
      unitId: unitsMap.get("A-101")?.id,
      subject: "Praise for Front Desk team",
      message: "Ko Hein Min and Daw May Phyo at the front desk are consistently courteous and handle courier deliveries exceptionally well.",
      date: dayjs().subtract(2, "day").toDate(),
      status: "Resolved",
    },
  });
  await prisma.feedback.create({
    data: {
      code: await code("FB"),
      residentId: residentsMap.get("A-202")?.id,
      unitId: unitsMap.get("A-202")?.id,
      subject: "Suggestion for EV Charging station",
      message: "Could management install Type 2 universal adapters for the ground-floor EV charging stalls?",
      date: dayjs().subtract(4, "day").toDate(),
      status: "In Progress",
    },
  });

  // 11. Documents
  console.log("Creating documents...");
  const docTypeRules = await prisma.documentType.findFirst({ where: { name: "Rules & Regulations" } });
  const docTypeContract = await prisma.documentType.findFirst({ where: { name: "Contract" } });
  const docTypeReport = await prisma.documentType.findFirst({ where: { name: "Financial Report" } });

  await prisma.document.create({
    data: {
      code: await code("DOC"),
      name: "Sky Haven Condo Bylaws & Resident Handbook 2026",
      documentTypeId: docTypeRules?.id,
      date: dayjs().subtract(3, "month").toDate(),
      status: "Active",
      remark: "Official approved handbook distributed to all resident owners and tenants",
    },
  });
  await prisma.document.create({
    data: {
      code: await code("DOC"),
      name: "Otis Elevator Annual Maintenance SLA Contract",
      documentTypeId: docTypeContract?.id,
      date: dayjs().subtract(6, "month").toDate(),
      status: "Active",
      remark: "24/7 breakdown dispatch guaranteed within 30 minutes",
    },
  });
  await prisma.document.create({
    data: {
      code: await code("DOC"),
      name: "Condo Management Q2 Financial Audit & Operations Report",
      documentTypeId: docTypeReport?.id,
      date: dayjs().subtract(2, "month").toDate(),
      status: "Active",
      remark: "Certified by KPMG Myanmar",
    },
  });

  // 12. Billing & Finance: Invoices, Payments, Utilities, Expenses (Past 12 Months!)
  console.log("Creating 12-month financial, billing, and expense history...");

  const now = dayjs();
  const months12 = Array.from({ length: 12 }, (_, i) => now.subtract(11 - i, "month"));

  // Expenses for past 12 months
  for (const m of months12) {
    const mDate = m.set("date", 10).toDate();
    const monthStr = m.format("MMMM YYYY");

    // Salaries
    await prisma.expense.create({
      data: {
        code: await code("EXP"),
        category: "Salaries",
        description: `Staff payroll & guard salaries - ${monthStr}`,
        vendor: "Sky Haven HR / Operations",
        amount: 6800,
        date: mDate,
        status: "Completed",
      },
    });

    // Utilities
    await prisma.expense.create({
      data: {
        code: await code("EXP"),
        category: "Utilities",
        description: `Common area electricity & water booster bill - ${monthStr}`,
        vendor: "Yangon Electricity Supply Corporation (YESC)",
        amount: Math.round(2600 + Math.random() * 400),
        date: mDate,
        status: "Completed",
      },
    });

    // Maintenance
    await prisma.expense.create({
      data: {
        code: await code("EXP"),
        category: "Maintenance",
        description: `Elevator SLA, pool chemicals & MEP supplies - ${monthStr}`,
        vendor: "Otis Myanmar & Aqua Pool Chem",
        amount: Math.round(1400 + Math.random() * 600),
        date: mDate,
        status: "Completed",
      },
    });

    // Marketing & Consumables
    await prisma.expense.create({
      data: {
        code: await code("EXP"),
        category: "Marketing",
        description: `Condo promotional listings & resident newsletters - ${monthStr}`,
        vendor: "Creative Hub Studio",
        amount: 650,
        date: mDate,
        status: "Completed",
      },
    });

    await prisma.expense.create({
      data: {
        code: await code("EXP"),
        category: "Other",
        description: `Office consumables, cleaning detergents & pest control - ${monthStr}`,
        vendor: "Fuji Stationery & Pest Buster",
        amount: 420,
        date: mDate,
        status: "Completed",
      },
    });
  }

  // Invoices & Payments & Utility Bills
  const occupiedUnitsList = Array.from(unitsMap.values()).filter((u) => u.status === "Occupied");

  for (let idx = 0; idx < occupiedUnitsList.length; idx++) {
    const unit = occupiedUnitsList[idx];
    const resident = residentsMap.get(unit.unitNumber);
    if (!resident) continue;

    // Monthly invoices for each month
    for (let mi = 0; mi < months12.length; mi++) {
      const m = months12[mi];
      const issueDate = m.startOf("month").set("date", 1).toDate();
      const dueDate = m.startOf("month").set("date", 15).toDate();
      const isCurrentMonth = mi === months12.length - 1;
      const isLastMonth = mi === months12.length - 2;

      // Fee calculations
      const maintFeeAmount = Number(unit.monthlyFee);
      const waterAmount = Math.round(25 + (idx % 4) * 8);
      const elecAmount = Math.round(65 + (idx % 5) * 14);
      const totalAmount = maintFeeAmount + waterAmount + elecAmount;

      // Status determination:
      // Past months are almost all Paid.
      // Current month: some Paid, some Pending, and 3 Overdue (due date set in the past!)
      let invStatus = "Paid";
      let actualDueDate = dueDate;

      if (isCurrentMonth) {
        if (idx < 7) {
          invStatus = "Paid";
        } else if (idx < 12) {
          invStatus = "Unpaid";
          actualDueDate = dayjs().add(8, "day").toDate(); // Pending
        } else {
          invStatus = "Unpaid";
          actualDueDate = dayjs().subtract(4, "day").toDate(); // Overdue!
        }
      } else if (isLastMonth && idx === 14) {
        invStatus = "Unpaid";
        actualDueDate = dayjs().subtract(20, "day").toDate(); // Overdue!
      }

      // Create Invoice
      const inv = await prisma.invoice.create({
        data: {
          code: await code("INV-{YEAR}"),
          unitId: unit.id,
          residentId: resident.id,
          issueDate,
          dueDate: actualDueDate,
          amount: totalAmount,
          status: invStatus,
          note: `Monthly maintenance & utilities for ${m.format("MMMM YYYY")}`,
          items: {
            create: [
              { description: `Monthly Maintenance Fee - ${unit.unitNumber}`, quantity: 1, unitPrice: maintFeeAmount },
              { description: "Electricity Consumption", quantity: 1, unitPrice: elecAmount },
              { description: "Water Usage Surcharge", quantity: 1, unitPrice: waterAmount },
            ],
          },
        },
      });

      // Create corresponding Payment if Paid
      if (invStatus === "Paid") {
        const payDate = dayjs(issueDate).add(5 + (idx % 7), "day").toDate();
        const payMethod = idx % 3 === 0 ? kbzPay : idx % 3 === 1 ? kbzBank : cash;
        await prisma.payment.create({
          data: {
            code: await code("PAY-{YEAR}"),
            invoiceId: inv.id,
            residentId: resident.id,
            paymentMethodId: payMethod?.id,
            amount: totalAmount,
            date: payDate,
            reference: `TXN-${m.format("YYYYMM")}-${String(1000 + idx)}`,
            status: "Completed",
          },
        });
      }

      // UtilityBill records
      if (elecUbt) {
        await prisma.utilityBill.create({
          data: {
            code: await code("UB"),
            typeId: elecUbt.id,
            unitId: unit.id,
            reading: 350 + idx * 25,
            amount: elecAmount,
            month: m.format("YYYY-MM"),
            dueDate: actualDueDate,
            status: invStatus === "Paid" ? "Paid" : "Unpaid",
          },
        });
      }
      if (waterUbt) {
        await prisma.utilityBill.create({
          data: {
            code: await code("UB"),
            typeId: waterUbt.id,
            unitId: unit.id,
            reading: 1800 + idx * 120,
            amount: waterAmount,
            month: m.format("YYYY-MM"),
            dueDate: actualDueDate,
            status: invStatus === "Paid" ? "Paid" : "Unpaid",
          },
        });
      }

      // MaintenanceFee records
      await prisma.maintenanceFee.create({
        data: {
          code: await code("MF-{YEAR}"),
          unitId: unit.id,
          amount: maintFeeAmount,
          month: m.format("YYYY-MM"),
          dueDate: actualDueDate,
          status: invStatus === "Paid" ? "Paid" : "Unpaid",
        },
      });

      // Late fees for overdue
      if (invStatus === "Unpaid" && dayjs(actualDueDate).isBefore(dayjs(), "day")) {
        await prisma.lateFee.create({
          data: {
            code: await code("LF"),
            invoiceId: inv.id,
            amount: 25,
            daysLate: Math.abs(dayjs().diff(dayjs(actualDueDate), "day")),
            status: "Unpaid",
          },
        });
      }
    }
  }

  console.log(`Demo seed completed successfully!`);
  console.log(`Total Buildings: ${await prisma.building.count()}`);
  console.log(`Total Units: ${await prisma.unit.count()} (${await prisma.unit.count({ where: { status: "Occupied" } })} Occupied)`);
  console.log(`Total Residents: ${await prisma.resident.count()}`);
  console.log(`Total Active Visitors: ${await prisma.visitor.count({ where: { status: "Checked In" } })}`);
  console.log(`Total Invoices: ${await prisma.invoice.count()}`);
  console.log(`Total Maintenance Requests: ${await prisma.maintenanceRequest.count()}`);
}

async function main() {
  if (process.env.SEED_DESKTOP_PEOPLE_ONLY === "1") {
    await seedDesktopPeople();
    return;
  }

  await seedReference();

  if (process.env.SEED_DESKTOP_TOWERS === "1") {
    await seedDesktopTowers();
    await seedDesktopPeople();
    return;
  }

  // Production bootstrap needs lookups and an admin, without demo financial data.
  if (process.env.SEED_REFERENCE_ONLY === "1") {
    console.log("Reference seed complete (demo data skipped).");
    return;
  }

  const buildingCount = await prisma.building.count();
  const force = process.env.SEED_FORCE === "1";

  if (force) {
    await cleanDemoData();
    await seedDemo();
  } else if (buildingCount === 0) {
    await seedDemo();
  } else {
    console.log(`Database already contains ${buildingCount} buildings. Use SEED_FORCE=1 to reseed.`);
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
