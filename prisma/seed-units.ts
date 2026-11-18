/**
 * Sky Haven — Bulk Unit Seeder (400 units)
 *
 * Run from project root (after `npm install`):
 *   npx tsx prisma/seed-units.ts
 *
 * What it does:
 *  - Adds Tower C (Green) and Tower D (Amber) each with 20 floors × 10 units = 200 units
 *  - Skips any unit whose unitNumber already exists (safe to re-run)
 *  - Unit types cycle: Studio, 1 Bed, 2 Bed, 2 Bed, 3 Bed, 3 Bed, 1 Bed, Studio, 2 Bed, Penthouse
 *  - Status distribution: ~60% Available, ~25% Occupied, ~10% Reserved, ~5% Maintenance
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function getOrCreateCounter(key: string): Promise<number> {
  const c = await prisma.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return c.value;
}

async function nextCode(prefix: string): Promise<string> {
  const val = await getOrCreateCounter(prefix);
  return `${prefix}-${String(val).padStart(3, "0")}`;
}

// Unit type pattern repeated per floor (10 units/floor)
const TYPE_PATTERN = [
  "Studio",       // xx01
  "1 Bedroom",    // xx02
  "2 Bedroom",    // xx03
  "2 Bedroom",    // xx04
  "3 Bedroom",    // xx05
  "3 Bedroom",    // xx06
  "1 Bedroom",    // xx07
  "Studio",       // xx08
  "2 Bedroom",    // xx09
  "Penthouse",    // xx10 (top corner unit)
];

// Rough status distribution
function pickStatus(floorLevel: number, unitPos: number): string {
  const seed = (floorLevel * 10 + unitPos) % 20;
  if (seed < 3)  return "Maintenance"; // 15%
  if (seed < 7)  return "Reserved";    // 20%
  if (seed < 12) return "Occupied";    // 25%
  return "Available";                   // 40%
}

interface UnitTypeInfo {
  id: string;
  bedrooms: number;
  bathrooms: number;
  size: number;
  monthlyFee: number;
}

async function main() {
  console.log("🏢 Sky Haven — Bulk Unit Seeder");
  console.log("Loading unit types...");

  const typeMap = new Map<string, UnitTypeInfo>();
  const dbTypes = await prisma.unitType.findMany();
  for (const t of dbTypes) {
    typeMap.set(t.name, {
      id: t.id,
      bedrooms: t.rooms > 1 ? t.rooms - 1 : 1,
      bathrooms: t.rooms > 2 ? Math.ceil((t.rooms - 1) / 2) : 1,
      size: t.size ?? 450,
      monthlyFee: Number(t.price),
    });
  }

  // Fallback sizes/fees if not in DB
  const defaults: Record<string, Partial<UnitTypeInfo>> = {
    "Studio":      { bedrooms: 1, bathrooms: 1, size: 450,  monthlyFee: 1200 },
    "1 Bedroom":   { bedrooms: 1, bathrooms: 1, size: 750,  monthlyFee: 1800 },
    "2 Bedroom":   { bedrooms: 2, bathrooms: 2, size: 1100, monthlyFee: 2500 },
    "3 Bedroom":   { bedrooms: 3, bathrooms: 2, size: 1500, monthlyFee: 3200 },
    "Penthouse":   { bedrooms: 4, bathrooms: 3, size: 2500, monthlyFee: 5000 },
  };
  for (const [name, def] of Object.entries(defaults)) {
    if (!typeMap.has(name)) {
      console.warn(`  ⚠ UnitType "${name}" not found — will skip those units`);
    } else {
      const existing = typeMap.get(name)!;
      typeMap.set(name, { ...def, ...existing } as UnitTypeInfo);
    }
  }

  const towers = [
    { letter: "C", name: "Tower C - Emerald",   color: "green",  manager: "Daw Phyu Zin",  year: 2025 },
    { letter: "D", name: "Tower D - Amber",      color: "orange", manager: "U Htet Myat",   year: 2025 },
  ];

  let totalCreated = 0;
  let totalSkipped = 0;

  for (const tower of towers) {
    console.log(`\n📌 ${tower.name}`);

    // Create building
    let building = await prisma.building.findFirst({ where: { name: tower.name } });
    if (!building) {
      building = await prisma.building.create({
        data: {
          code: await nextCode("BLD"),
          name: tower.name,
          address: "No. 45, Kabar Aye Pagoda Road, Bahan, Yangon",
          manager: tower.manager,
          constructionYear: tower.year,
          status: "Active",
          color: tower.color,
          layoutCols: 10,
          layoutRows: 5,
          floorHeight: 3,
        },
      });
      console.log(`  ✅ Created building: ${building.name}`);
    } else {
      console.log(`  ℹ Building already exists: ${building.name}`);
    }

    // Create 20 floors
    for (let floorNum = 1; floorNum <= 20; floorNum++) {
      const floorLabel =
        floorNum === 1  ? "Ground Floor" :
        floorNum <= 5   ? `${floorNum}th Floor - Lower Zone` :
        floorNum <= 10  ? `${floorNum}th Floor - Mid Zone` :
        floorNum <= 15  ? `${floorNum}th Floor - Upper Zone` :
                          `${floorNum}th Floor - Sky Zone`;

      const floorType = floorNum >= 18 ? "Premium" : "Residential";

      let floor = await prisma.floor.findFirst({
        where: { buildingId: building.id, level: floorNum },
      });
      if (!floor) {
        floor = await prisma.floor.create({
          data: {
            code: await nextCode("FL"),
            buildingId: building.id,
            name: `${floorLabel}`,
            level: floorNum,
            type: floorType,
          },
        });
      }

      // Create 10 units per floor
      for (let unitPos = 1; unitPos <= 10; unitPos++) {
        const unitNumber = `${tower.letter}-${floorNum}${String(unitPos).padStart(2, "0")}`;
        const typeName   = TYPE_PATTERN[unitPos - 1];
        const typeInfo   = typeMap.get(typeName);

        if (!typeInfo) {
          console.warn(`    ⚠ Skipping ${unitNumber}: type "${typeName}" missing`);
          totalSkipped++;
          continue;
        }

        // Skip if already exists
        const existing = await prisma.unit.findUnique({ where: { unitNumber } });
        if (existing) {
          totalSkipped++;
          continue;
        }

        const status = pickStatus(floorNum, unitPos);
        // Penthouse on top 2 floors only mark as Available/Reserved for realism
        const finalStatus =
          typeName === "Penthouse" && floorNum < 18 ? "Available" : status;

        await prisma.unit.create({
          data: {
            code:        await nextCode("UNT"),
            unitNumber,
            buildingId:  building.id,
            floorId:     floor.id,
            unitTypeId:  typeInfo.id,
            bedrooms:    typeInfo.bedrooms,
            bathrooms:   typeInfo.bathrooms,
            size:        typeInfo.size,
            monthlyFee:  typeInfo.monthlyFee,
            layoutX:     (unitPos - 1) % 10,
            layoutY:     Math.floor((unitPos - 1) / 10),
            status:      finalStatus,
          },
        });

        totalCreated++;
        if (totalCreated % 50 === 0) {
          console.log(`  ... ${totalCreated} units created so far`);
        }
      }
    }
  }

  console.log(`\n✅ Done!`);
  console.log(`   Created : ${totalCreated} units`);
  console.log(`   Skipped : ${totalSkipped} (already existed)`);
}

main()
  .catch((e) => {
    console.error("❌ Error:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
