const { createHash } = require("node:crypto");
const { closeSync, fsyncSync, openSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { Prisma, PrismaClient } = require("@prisma/client");

const modelPath = "public/condo/max-residence-towers-plan.glb";
const normalize = (value) => value.toUpperCase().replace(/^UNIT[\s_-]*/, "").replace(/[^A-Z0-9]/g, "");
const towerKey = (name) => /^tower\s+([AB])\b/i.exec(name ?? "")?.[1]?.toUpperCase();
const demoPattern = ["Available", "Occupied", "Available", "Reserved", "Occupied", "Available", "Maintenance", "Occupied", "Available", "Reserved", "Occupied"];

function readRegister(bytes) {
  if (bytes.toString("ascii", 0, 4) !== "glTF") throw new Error("Expected the residence GLB.");
  const { nodes } = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const homes = nodes.filter(({ extras }) => typeof extras?.unitNumber === "string");
  const register = new Map(homes.map(({ extras }) => [normalize(extras.unitNumber), extras]));
  if (homes.length !== 434 || register.size !== 434) throw new Error("Expected 434 distinct residences in the GLB.");
  return register;
}

function hasLinkedData(unit) {
  return Boolean(unit.interiorModelFileId) || Object.values(unit._count).some((count) => count > 0);
}

function isLegacyGridUnit(unit) {
  const number = /^([CD])-(1[0-9]|20|[1-9])(0[1-9]|10)$/.exec(unit.unitNumber);
  return Boolean(number && towerKey(unit.building?.name) === { C: "A", D: "B" }[number[1]] &&
    unit.floor?.level === Number(number[2]) && unit.floor.buildingId === unit.building?.id);
}

function snapshot({ building, floor, _count, ...unit }) {
  return unit;
}

function planDemoStatuses(homes) {
  const ordered = [...homes].sort((a, b) => a.unit.createdAt - b.unit.createdAt);
  const earlier = ordered.slice(0, -432);
  const added = ordered.slice(-432);
  // The seed assigns consecutive UNT codes even when the individual inserts get different timestamps.
  const codes = added.map(({ unit }) => Number(/^UNT-(\d+)$/.exec(unit.code)?.[1])).sort((a, b) => a - b);
  const consecutive = codes.every((code, index) => Number.isSafeInteger(code) && code === codes[0] + index);
  const separate = earlier.length === 2 && earlier.every(({ unit }) => unit.createdAt < added[0].unit.createdAt);
  if (!consecutive || !separate || earlier.some(({ home }) => home.level >= 21)) {
    throw new Error("Could not verify the 432 seeded homes by creation order and consecutive UNT codes. Review the residence records before applying demo statuses.");
  }
  const addedIds = new Set(added.map(({ unit }) => unit.id));
  const floors = new Map();
  for (const entry of homes) {
    const key = `${entry.home.tower}:${entry.home.level}`;
    if (!floors.has(key)) floors.set(key, []);
    floors.get(key).push(entry);
  }

  const changes = [];
  for (const floor of floors.values()) {
    const { tower, level } = floor[0].home;
    const offset = level * 3 + (tower === "B" ? 4 : 0);
    floor.forEach(({ unit }, index) => {
      const status = demoPattern[(offset + index) % demoPattern.length];
      if (status !== "Available" && addedIds.has(unit.id) && unit.status === "Available" &&
          !hasLinkedData(unit) && unit.unitTypeId === null && unit.layoutX === null && unit.layoutY === null &&
          Number(unit.monthlyFee) === 0) {
        changes.push({ before: snapshot(unit), status });
      }
    });
  }
  const codeRange = `${codes[0]}–${codes.at(-1)}`;
  return { changes, codeRange };
}

async function buildPlan(tx, register, modelHash, demoStatuses = false) {
  const units = await tx.unit.findMany({
    orderBy: { unitNumber: "asc" },
    include: {
      building: { select: { id: true, name: true } },
      floor: { select: { level: true, buildingId: true } },
      _count: true,
    },
  });
  const found = new Map();
  const candidates = [];
  const protectedUnits = [];
  for (const unit of units) {
    const key = normalize(unit.unitNumber);
    const home = register.get(key);
    if (!home) {
      if (isLegacyGridUnit(unit) && !hasLinkedData(unit)) candidates.push(unit);
      else protectedUnits.push(unit);
      continue;
    }
    if (found.has(key) || towerKey(unit.building?.name) !== home.tower ||
        unit.floor?.level !== home.level || unit.floor.buildingId !== unit.building?.id) {
      throw new Error(`Verify the tower and floor for ${unit.unitNumber} before cleaning up legacy units.`);
    }
    found.set(key, { unit, home });
  }
  if (found.size !== register.size) throw new Error(`Expected all ${register.size} residences, found ${found.size}.`);

  const records = candidates.map(snapshot);
  const demo = demoStatuses ? planDemoStatuses([...found.values()]) : null;
  const statusChanges = demo?.changes ?? [];
  const seedCodeRange = demo?.codeRange ?? null;
  const token = createHash("sha256").update(JSON.stringify({ modelHash, records, demoStatuses, seedCodeRange, statusChanges })).digest("hex");
  return { total: units.length, homes: found.size, candidates, protectedUnits, records, statusChanges, seedCodeRange, modelHash, token };
}

function preview(plan) {
  const groups = new Map();
  for (const unit of plan.candidates) {
    const tower = unit.building.name;
    const key = JSON.stringify([tower, unit.status]);
    const group = groups.get(key) ?? { tower, status: unit.status, units: 0 };
    group.units++;
    groups.set(key, group);
  }
  console.log({ currentUnits: plan.total, registerHomes: plan.homes, candidates: plan.candidates.length,
    otherUnitsToKeep: plan.protectedUnits.length, projectedUnits: plan.total - plan.candidates.length });
  console.table([...groups.values()]);
  console.table(plan.protectedUnits.map((unit) => ({
    unit: unit.unitNumber,
    tower: unit.building?.name ?? "Unassigned",
    relatedRecords: Object.values(unit._count).reduce((sum, count) => sum + count, 0),
    interiorModel: Boolean(unit.interiorModelFileId),
  })));
  if (plan.statusChanges.length) {
    const counts = new Map();
    for (const { status } of plan.statusChanges) counts.set(status, (counts.get(status) ?? 0) + 1);
    console.log(`Demo status changes for newly seeded homes (UNT ${plan.seedCodeRange})`);
    console.table([...counts].map(([status, units]) => ({ status, units })));
  }
  console.log(`Review token: ${plan.token}`);
}

function writeBackup(directory, plan) {
  const stamp = new Date().toISOString().replaceAll(":", "-");
  const path = join(directory, `residence-legacy-${stamp}-${plan.token.slice(0, 12)}.json`);
  const file = openSync(path, "wx", 0o600);
  try {
    writeFileSync(file, JSON.stringify({
      modelSha256: plan.modelHash,
      reviewToken: plan.token,
      units: plan.records,
      seedCodeRange: plan.seedCodeRange,
      demoStatusChanges: plan.statusChanges,
    }, null, 2));
    fsyncSync(file);
  } finally {
    closeSync(file);
  }
  return path;
}

async function applyCleanup(tx, register, modelHash, approvedToken, backupDirectory, demoStatuses = false) {
  const initial = await buildPlan(tx, register, modelHash, demoStatuses);
  if (initial.token !== approvedToken) throw new Error("The cleanup candidates changed. Run the preview again.");
  if (!initial.records.length && !initial.statusChanges.length) {
    return { deletedUnits: 0, demoStatusesSet: 0, unitsRemaining: initial.total };
  }

  // Lock the approved rows before reading their relations again. New foreign-key links wait on these locks.
  const ids = initial.records.map(({ id }) => id);
  const idsToLock = [...ids, ...initial.statusChanges.map(({ before }) => before.id)];
  await tx.$queryRaw`SELECT id FROM "Unit" WHERE id IN (${Prisma.join(idsToLock)}) ORDER BY id FOR UPDATE`;
  const plan = await buildPlan(tx, register, modelHash, demoStatuses);
  if (plan.token !== approvedToken) throw new Error("The cleanup candidates changed. Run the preview again.");

  const backup = writeBackup(backupDirectory, plan);
  const deleted = ids.length ? await tx.unit.deleteMany({ where: { id: { in: ids } } }) : { count: 0 };
  if (deleted.count !== ids.length) throw new Error("The deleted count did not match the preview. Cleanup rolled back.");
  const statuses = new Map();
  for (const { before, status } of plan.statusChanges) {
    if (!statuses.has(status)) statuses.set(status, []);
    statuses.get(status).push(before.id);
  }
  for (const [status, unitIds] of statuses) {
    const updated = await tx.unit.updateMany({ where: { id: { in: unitIds }, status: "Available" }, data: { status } });
    if (updated.count !== unitIds.length) throw new Error("The status count did not match the preview. Cleanup rolled back.");
  }
  return { deletedUnits: deleted.count, demoStatusesSet: plan.statusChanges.length, unitsRemaining: await tx.unit.count(), backup };
}

async function main(args) {
  const demoStatuses = args[0] === "--demo-statuses";
  const command = demoStatuses ? args.slice(1) : args;
  const [flag, token, directory] = command;
  if (command.length && (command.length !== 3 || flag !== "--apply" || !/^[a-f0-9]{64}$/.test(token))) {
    throw new Error("Usage: node scripts/cleanup-residence-legacy.cjs [--demo-statuses] [--apply REVIEW_TOKEN BACKUP_DIRECTORY]");
  }

  const bytes = readFileSync(modelPath);
  const register = readRegister(bytes);
  const modelHash = createHash("sha256").update(bytes).digest("hex");
  const db = new PrismaClient();
  try {
    if (flag === "--apply") {
      // Read committed gives the second read a fresh snapshot after waiting for locks.
      const result = await db.$transaction((tx) => applyCleanup(tx, register, modelHash, token, directory, demoStatuses), {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        timeout: 60_000,
      });
      console.log(result);
    } else {
      preview(await buildPlan(db, register, modelHash, demoStatuses));
    }
  } finally {
    await db.$disconnect();
  }
}

module.exports = { applyCleanup, buildPlan, readRegister };

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
