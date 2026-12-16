import { PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const url = new URL(process.env.DATABASE_URL);
assert(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/max_residence");
const name = "max-residence-towers-plan.glb";
const data = await readFile(new URL("../public/condo/" + name, import.meta.url));
assert.equal(data.toString("ascii", 0, 4), "glTF");
const { nodes } = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
const homes = nodes.map(n => n.extras).filter(e => e?.unitNumber);
const upper = nodes.flatMap(n => n.extras?.unitRef ? [n.extras.unitRef] : []);
assert.equal(homes.length, 434);
assert.equal(new Set(homes.map(h => h.unitNumber)).size, 434);
assert.deepEqual(upper.sort(), homes.filter(h => h.upperLevel === 25).map(h => h.unitNumber).sort());
assert.equal(upper.length, 4);
const db = new PrismaClient();
try {
  await db.$transaction(async tx => {
    const marker = "max-residence-plan-v1";
    if (await tx.setting.findUnique({ where: { key: marker } })) {
      console.log("MAX already seeded. Existing records preserved.");
      return;
    }
    if (await tx.building.count() || await tx.unit.count()) throw Error("Expected empty property inventory");
    const file = await tx.storedFile.create({
      data: { name, data, size: data.length, mimeType: "model/gltf-binary" }, select: { id: true },
    });
    const types = new Map();
    const units = [];
    for (const tower of ["A", "B"]) {
      const building = await tx.building.create({ data: {
        name: "Tower " + tower, code: "MAX-" + tower, floorHeight: 3.2,
        color: tower === "A" ? "blue" : "teal", modelFileId: file.id,
      } });
      for (let level = 4; level <= 25; level++) {
        const rows = homes.filter(h => h.tower === tower && h.level === level);
        assert.equal(rows.length, level <= 22 ? 11 : level === 23 ? (tower === "A" ? 3 : 9)
          : level === 24 ? (tower === "A" ? 1 : 3) : 0);
        const floor = await tx.floor.create({ data: {
          buildingId: building.id, name: "Floor " + level, level, code: "MAX-" + tower + "-" + level,
        } });
        for (const h of rows) {
          assert(h.totalAreaM2 > 0 && h.architectLayout);
          // Bedroom/bathroom estimates follow the furnished sample family.
          const bedrooms = h.upperLevel ? 4 : /^T[AB]-2/.test(h.architectLayout) ? 2 : 3;
          if (!types.has(h.architectLayout)) {
            const type = await tx.unitType.create({ data: {
              name: h.architectLayout, code: "MAX-T-" + (types.size + 1), rooms: bedrooms + 1,
            } });
            types.set(h.architectLayout, type.id);
          }
          units.push({
            buildingId: building.id, floorId: floor.id, code: "MAX-U-" + (units.length + 1),
            unitNumber: h.unitNumber, unitTypeId: types.get(h.architectLayout),
            bedrooms, bathrooms: bedrooms + 1, size: Math.round(h.totalAreaM2 * 10.76391041671),
          });
        }
      }
    }
    assert.equal(units.length, homes.length);
    await tx.unit.createMany({ data: units });
    await tx.setting.update({ where: { key: "condo-info" }, data: { value: { condoName: "MAX Residence" } } });
    await tx.setting.create({ data: { key: marker, value: true } });
    console.log("Tower A 213, Tower B 221. Four duplexes counted once.");
  }, { isolationLevel: "Serializable", timeout: 60000 });
} finally {
  await db.$disconnect();
}
