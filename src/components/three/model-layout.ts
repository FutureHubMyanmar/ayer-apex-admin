import type { Object3D } from "three";
import { normalizeName } from "./layout";
import type { SceneData, SceneUnit } from "./types";

type ModelFloor = { level: number; node: Object3D; units: Object3D[]; continuationOf?: number };
type ModelTower = { key: string; node: Object3D; floors: ModelFloor[] };

/** Read the tower, level and unit metadata exported with a modeled floor plan. */
export function readModelTowers(root: Object3D): ModelTower[] {
  return root.children.flatMap((node) => {
    const { tower, residentialLevels } = node.userData;
    if (typeof tower !== "string" || !Array.isArray(residentialLevels) || residentialLevels.length !== 2) return [];
    const floors = node.children.flatMap<ModelFloor>((floor) => {
      const { level, unitCount, continuationOf } = floor.userData;
      if (!Number.isInteger(level) || !Number.isInteger(unitCount) || unitCount < 0) return [];
      const units = floor.children.flatMap((section) => section.children.filter((unit) => (
        unit.userData.tower === tower && unit.userData.level === level
      )));
      if (unitCount === 0 && Number.isInteger(continuationOf) && continuationOf < level &&
          units.length > 0 && units.every((unit) => typeof unit.userData.unitRef === "string")) {
        return [{ level, node: floor, units, continuationOf }];
      }
      if (unitCount > 0 && units.length === unitCount && units.every((unit) => typeof unit.userData.unitNumber === "string")) {
        return [{ level, node: floor, units }];
      }
      return [];
    }).sort((a, b) => a.level - b.level);
    if (floors.length === 0) return [];
    const [first, last] = residentialLevels;
    if (floors.length !== last - first + 1 || floors.some((floor, index) => floor.level !== first + index)) return [];
    for (const floor of floors) {
      if (floor.continuationOf === undefined) continue;
      const lower = floors.find((candidate) => candidate.level === floor.continuationOf);
      const keys = new Set(lower?.units.filter((unit) => unit.userData.upperLevel === floor.level)
        .map((unit) => unit.userData.unitNumber));
      if (floor.units.length !== keys.size || !floor.units.every((unit) => keys.delete(unit.userData.unitRef))) return [];
    }
    return [{ key: normalizeName(tower), node, floors }];
  });
}

/** Link status only when the record belongs to the modeled tower and level. */
export function matchModelTowers(towers: ModelTower[], scenes: SceneData[]) {
  return towers.map((tower) => {
    const scene = scenes.find(({ building }) => {
      const key = /^tower[\s_-]+([a-z\d]+)\b/i.exec(building.name)?.[1];
      return key !== undefined && normalizeName(key) === tower.key;
    });
    const floors = new Map(scene?.floors.map((floor) => [floor.level, floor]));
    const units = new Map(scene?.units.map((unit) => [normalizeName(unit.unitNumber), unit]));
    return {
      ...tower,
      scene,
      floors: tower.floors.map((floor) => {
        const record = floors.get(floor.level);
        const statusFloor = floors.get(floor.continuationOf ?? floor.level);
        const matches = new Map<Object3D, SceneUnit>();
        if (statusFloor) {
          for (const node of floor.units) {
            const unit = units.get(normalizeName(node.userData.unitNumber ?? node.userData.unitRef));
            if (unit?.floorId === statusFloor.id) matches.set(node, unit);
          }
        }
        return { ...floor, record, matches, filterId: record?.id ?? `model-floor:${tower.key}:${floor.level}` };
      }),
    };
  });
}
