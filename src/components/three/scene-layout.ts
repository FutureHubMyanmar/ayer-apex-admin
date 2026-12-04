import { DEFAULT_OVERLAY, type Layout, type Overlay, type SceneData, type SceneBuilding, type SceneUnit } from "./types";

type Point = [number, number, number];
export type InteriorVolume = { unit: SceneUnit; position: Point; size: Point };
type StatusPane = { position: Point; width: number; height: number; rotation: number; status: string };

/** Put outward-facing panes on the floor's perimeter. Filters leave gaps without moving the perimeter. */
export function statusGlazing(rooms: readonly InteriorVolume[], visibleStatuses: readonly string[]): StatusPane[] {
  const edges = rooms.map(({ unit, position: [x, y, z], size: [w, h, d] }) => ({
    status: unit.status, x, y, z, w, h, d,
    left: x - w / 2, right: x + w / 2, back: z - d / 2, front: z + d / 2,
  }));
  const left = Math.min(...edges.map((room) => room.left));
  const right = Math.max(...edges.map((room) => room.right));
  const back = Math.min(...edges.map((room) => room.back));
  const front = Math.max(...edges.map((room) => room.front));
  const panes: StatusPane[] = [];
  const offset = 0.018;

  for (const room of edges) {
    if (!visibleStatuses.includes(room.status)) continue;
    const { x, y, z, w, h, d, status } = room;
    const add = (position: Point, width: number, rotation: number) =>
      panes.push({ position, width: width * 0.98, height: h * 0.86, rotation, status });

    if (Math.abs(room.front - front) < 0.01) add([x, y, front + offset], w, 0);
    if (Math.abs(room.back - back) < 0.01) add([x, y, back - offset], w, Math.PI);
    if (Math.abs(room.left - left) < 0.01) add([left - offset, y, z], d, -Math.PI / 2);
    if (Math.abs(room.right - right) < 0.01) add([right + offset, y, z], d, Math.PI / 2);
  }
  return panes;
}

export const hasSceneModels = (data?: SceneData) => !!data && (!!data.building.modelUrl || !!data.buildings?.some((b) => b.modelUrl));

/** Keep every tower's units, floors and model settings together in the combined view. */
export function splitBuildingScenes(data: SceneData): SceneData[] {
  if (data.building.id !== "all") return [data];
  return (data.buildings ?? []).map((building) => {
    const floors = data.floors.filter((f) => f.buildingId === building.id);
    const floorIds = new Set(floors.map((f) => f.id));
    return {
      building,
      floors,
      units: data.units.filter((u) => u.buildingId ? u.buildingId === building.id : !!u.floorId && floorIds.has(u.floorId)),
      summary: {},
    };
  });
}

export type SceneGroup = { key: string; scenes: SceneData[] };

export function separateFootprints(a: Overlay, b: Overlay) {
  return 1 - a.right <= b.left || 1 - b.right <= a.left || 1 - a.front <= b.back || 1 - b.front <= a.back;
}

/** Share one physical model only when the buildings explicitly occupy separate regions. */
export function groupBuildingScenes(scenes: SceneData[], mode: "blocks" | "model", siteModel?: Pick<SceneBuilding, "modelUrl" | "modelScale">): SceneGroup[] {
  // The combined site view has one physical model with multiple logical towers.
  if (mode === "model" && siteModel?.modelUrl && scenes.length) {
    return [{ key: "site:" + siteModel.modelUrl, scenes: scenes.map((scene) => ({
      ...scene,
      building: { ...scene.building, modelUrl: siteModel.modelUrl, modelKind: "building", modelScale: siteModel.modelScale },
    })) }];
  }
  const groups: SceneGroup[] = [];
  for (const scene of scenes) {
    const b = scene.building;
    const shared = mode === "model" && b.modelKind === "building" && b.modelUrl && b.modelOverlay
      ? groups.find((g) => g.scenes.every(({ building: other }) => other.modelKind === "building" && other.modelUrl === b.modelUrl
        && !!other.modelOverlay && separateFootprints(other.modelOverlay, b.modelOverlay!)))
      : undefined;
    if (shared) shared.scenes.push(scene);
    else groups.push({ key: b.id, scenes: [scene] });
  }
  return groups;
}

export function arrangeSceneGroups(groups: SceneGroup[], widths: Record<string, number>, gap = 12) {
  const measured = groups.map((group) => ({ group, width: widths[group.key] ?? Math.max(...group.scenes.map((s) => s.building.layoutCols), 1) * 4 }));
  const total = measured.reduce((sum, g) => sum + g.width, 0) + Math.max(0, measured.length - 1) * gap;
  let cursor = -total / 2;
  return measured.map(({ group, width }) => {
    const x = cursor + width / 2;
    cursor += width + gap;
    return { group, width, x };
  });
}

export function modelScaleForScenes(scenes: SceneData[], modelHeight: number, autoOverlay: Overlay) {
  return Math.max(...scenes.map((scene) => {
    // Alignment edits move the zones, rather than rescaling the underlying model.
    const band = (autoOverlay.top - autoOverlay.bottom) * modelHeight;
    return (band > 0 ? Math.max(scene.floors.length, 1) * scene.building.floorHeight / band : 1) * (scene.building.modelScale || 1);
  }), 0.000001);
}

export function autoTowerOverlay(base: Overlay, index: number, count: number, detected: Pick<Overlay, "left" | "right" | "front" | "back">[] = []): Overlay {
  if (count < 2) return base;
  const inset = Math.min(0.02, 0.1 / count);
  return { ...base, left: index / count + inset, right: 1 - (index + 1) / count + inset,
    ...(detected.length === count ? detected[index] : {}) };
}

/** Default to separate tower regions when the site has not been aligned yet. */
export function assignTowerFootprints(scenes: SceneData[], autoOverlay: Overlay, detected: Pick<Overlay, "left" | "right" | "front" | "back">[] = []): SceneData[] {
  if (scenes.length < 2) return scenes;
  const explicit = scenes.every((s, i) => !!s.building.modelOverlay && scenes.slice(0, i).every((other) =>
    !!other.building.modelOverlay && separateFootprints(s.building.modelOverlay!, other.building.modelOverlay)));
  if (explicit) return scenes;
  return scenes.map((scene, i) => ({
    ...scene,
    building: { ...scene.building, modelOverlay: autoTowerOverlay(scene.building.modelOverlay ?? autoOverlay, i, scenes.length, detected) },
  }));
}

/** Zones must fill the selected band even when the model has an additional scale. */
export function zoneStoreyHeight(modelHeight: number, scale: number, overlay: Overlay, floors: number) {
  return (overlay.top - overlay.bottom) * modelHeight * scale / Math.max(floors, 1);
}

export function towerFootprint(overlay: Overlay, side: "whole" | "left" | "right"): Overlay {
  return { ...overlay, left: side === "right" ? 0.52 : DEFAULT_OVERLAY.left, right: side === "left" ? 0.52 : DEFAULT_OVERLAY.right };
}

/** Map a grid rectangle into the selected footprint, with the editor's rotation. */
export function gridToFootprint(l: Layout, cols: number, rows: number, rotation: Overlay["rotation"]) {
  const u0 = l.x / cols, u1 = (l.x + l.w) / cols, v0 = l.y / rows, v1 = (l.y + l.d) / rows;
  const corners: [number, number][] = [[u0, v0], [u1, v1]].map(([u, v]) =>
    rotation === 90 ? [1 - v, u] : rotation === 180 ? [1 - u, 1 - v] : rotation === 270 ? [v, 1 - u] : [u, v]
  );
  const [a, b] = corners;
  return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) };
}
