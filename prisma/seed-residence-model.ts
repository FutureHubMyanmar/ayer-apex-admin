import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadEnvConfig } from "@next/env";
import { Prisma, PrismaClient } from "@prisma/client";
import { Object3D } from "three";
import { normalizeName } from "../src/components/three/layout";
import { readModelTowers } from "../src/components/three/model-layout";
import { nextCode } from "../src/lib/server/codes";

type ModelUnit = { unitNumber: string; size: number | null };
type FloorSpec = { tower: string; level: number; units: ModelUnit[] };

async function readFloors(): Promise<FloorSpec[]> {
  const bytes = await readFile(new URL("../public/condo/max-residence-towers-plan.glb", import.meta.url));
  if (bytes.toString("ascii", 0, 4) !== "glTF") throw new Error("The residence model is not a GLB.");
  const { scene = 0, scenes, nodes } = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))) as {
    scene?: number;
    scenes: { nodes: number[] }[];
    nodes: { children?: number[]; extras?: Record<string, unknown> }[];
  };

  // Reuse the viewer's matching rules with only the node hierarchy and metadata.
  const objects = nodes.map(({ extras }) => {
    const node = new Object3D();
    node.userData = extras ?? {};
    return node;
  });
  nodes.forEach(({ children }, index) => {
    for (const child of children ?? []) objects[index].add(objects[child]);
  });
  const root = new Object3D();
  for (const index of scenes[scene].nodes) root.add(objects[index]);
  const towers = readModelTowers(root);
  if (towers.length !== 2 || !towers.some(({ key }) => key === "A") || !towers.some(({ key }) => key === "B")) {
    throw new Error("Could not verify both Sky Haven tower layouts.");
  }
  return towers.flatMap(({ key, floors }) => floors
    .filter(({ continuationOf }) => continuationOf === undefined)
    .map(({ level, units }) => ({
      tower: key,
      level,
      units: units.map(({ userData }) => ({
        unitNumber: userData.unitNumber as string,
        size: Number.isFinite(userData.totalAreaM2) && userData.totalAreaM2 > 0
          ? Math.round(userData.totalAreaM2 * 10.76391041671)
          : null,
      })),
    })));
}

async function backfill(tx: Prisma.TransactionClient, floors: FloorSpec[], apply: boolean) {
  const buildings = await tx.building.findMany({
    select: { id: true, name: true, floors: { select: { id: true, level: true } } },
  });
  const target = new Map(["A", "B"].map((tower) => {
    const matches = buildings.filter(({ name }) => {
      const label = /^tower[\s_-]+([a-z\d]+)\b/i.exec(name)?.[1];
      return label !== undefined && normalizeName(label) === tower;
    });
    if (matches.length !== 1) throw new Error(`Expected exactly one Tower ${tower}.`);
    return [tower, matches[0]] as const;
  }));

  const numbers = floors.flatMap(({ units }) => units.map(({ unitNumber }) => normalizeName(unitNumber)));
  const modeledNumbers = new Set(numbers);
  if (modeledNumbers.size !== numbers.length) throw new Error("The model contains duplicate unit numbers.");

  // Include detached units whose stored number differs in spacing, punctuation, or case.
  const existing = await tx.unit.findMany({
    select: { id: true, unitNumber: true, buildingId: true, floorId: true },
  });
  const byNumber = new Map<string, typeof existing>();
  for (const unit of existing) {
    const key = normalizeName(unit.unitNumber);
    if (modeledNumbers.has(key)) byNumber.set(key, [...(byNumber.get(key) ?? []), unit]);
  }

  const buildingNames = new Map(buildings.map(({ id, name }) => [id, name]));
  const floorNames = new Map(buildings.flatMap(({ name, floors }) =>
    floors.map(({ id, level }) => [id, `${name} · Floor ${level}`] as const),
  ));
  const conflicts: {
    modeledUnit: string;
    existingUnit: string;
    target: string;
    currentTower: string;
    currentFloor: string;
    reason: string;
  }[] = [];
  const plan = floors.map(({ tower, level, units }) => {
    const building = target.get(tower)!;
    const matchingFloors = building.floors.filter((floor) => floor.level === level);
    if (matchingFloors.length > 1) throw new Error(`${building.name} has more than one record for Floor ${level}.`);
    const floor = matchingFloors[0];
    const missing: ModelUnit[] = [];
    const link: typeof existing = [];
    for (const modelUnit of units) {
      const matches = byNumber.get(normalizeName(modelUnit.unitNumber)) ?? [];
      if (!matches.length) missing.push(modelUnit);
      for (const unit of matches) {
        const wrongBuilding = unit.buildingId !== null && unit.buildingId !== building.id;
        const wrongFloor = unit.floorId !== null && unit.floorId !== floor?.id;
        if (matches.length > 1 || wrongBuilding || wrongFloor) {
          conflicts.push({
            modeledUnit: modelUnit.unitNumber,
            existingUnit: unit.unitNumber,
            target: `${building.name} · Floor ${level}`,
            currentTower: unit.buildingId ? buildingNames.get(unit.buildingId) ?? unit.buildingId : "Unassigned",
            currentFloor: unit.floorId ? floorNames.get(unit.floorId) ?? unit.floorId : "Unassigned",
            reason: matches.length > 1 ? "Multiple units match this number" : "Different building or floor",
          });
        } else if (unit.buildingId === null || unit.floorId === null) {
          link.push(unit);
        }
      }
    }
    return { building, floor, level, missing, link, modeled: units.length };
  });

  if (conflicts.length) {
    console.table(conflicts);
    throw new Error("Resolve the unit conflicts above before seeding. No rows were changed.");
  }

  const pending = plan.filter(({ floor, missing, link }) => !floor || missing.length > 0 || link.length > 0);
  console.table(pending.map(({ building, floor, level, missing, link, modeled }) => ({
    tower: building.name,
    floor: level,
    createFloor: !floor,
    unitsInModel: modeled,
    addUnits: missing.length,
    linkExisting: link.map(({ unitNumber }) => unitNumber).join(", "),
  })));
  const summary = {
    newFloors: pending.filter(({ floor }) => !floor).length,
    newUnits: pending.reduce((sum, { missing }) => sum + missing.length, 0),
    linkedUnits: pending.reduce((sum, { link }) => sum + link.length, 0),
  };
  if (!apply) return summary;

  for (const item of pending) {
    const floor = item.floor ?? await tx.floor.create({
      data: { code: await nextCode(tx, "FL"), buildingId: item.building.id, name: `Floor ${item.level}`, level: item.level },
      select: { id: true },
    });
    if (item.link.length) {
      const { count } = await tx.unit.updateMany({
        where: { id: { in: item.link.map(({ id }) => id) } },
        data: { buildingId: item.building.id, floorId: floor.id },
      });
      if (count !== item.link.length) throw new Error("Some units changed during the backfill. No rows were changed.");
    }
    for (const unit of item.missing) {
      await tx.unit.create({
        data: { ...unit, code: await nextCode(tx, "UNT"), buildingId: item.building.id, floorId: floor.id },
      });
    }
  }
  return summary;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some((argument) => argument !== "--apply")) {
    throw new Error("Usage: npm run db:seed:residence-model [-- --apply]");
  }
  const apply = args.includes("--apply");
  loadEnvConfig(fileURLToPath(new URL("../", import.meta.url)));
  const floors = await readFloors();
  const db = new PrismaClient();
  try {
    const { newFloors, newUnits, linkedUnits } = await db.$transaction((tx) => backfill(tx, floors, apply), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 30_000,
    });
    if (apply) {
      console.log(`Added ${newFloors} floors and ${newUnits} units. Linked ${linkedUnits} existing units.`);
    } else {
      console.log(`Dry run: add ${newFloors} floors, add ${newUnits} units, link ${linkedUnits} existing units. Use --apply to make these changes.`);
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
