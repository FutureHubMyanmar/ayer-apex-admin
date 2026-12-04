import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { propertyResources } from "../src/lib/server/resources/property";
import { createTranslucentMaterials, curtainWallSides, detectFloorBand, detectTowerFootprints } from "../src/components/three/template";
import { arrangeSceneGroups, assignTowerFootprints, autoTowerOverlay, gridToFootprint, groupBuildingScenes, hasSceneModels, modelScaleForScenes, splitBuildingScenes, statusGlazing, towerFootprint, zoneStoreyHeight, type InteriorVolume } from "../src/components/three/scene-layout";
import { DEFAULT_OVERLAY, type SceneData, type SceneUnit } from "../src/components/three/types";

test("the curtain wall keeps its sides and leaves the podium deck plane to the slab", () => {
  const closed = new THREE.BoxGeometry(92, 10.5, 52);
  const sides = curtainWallSides(closed);
  assert.equal(closed.index?.count, 36);
  assert.equal(sides?.index?.count, 24);
  assert.ok(sides?.hasAttribute("uv"));
  sides?.dispose();
  closed.dispose();
});

test("see-through materials keep each model finish and leave its originals intact", () => {
  const wall = new THREE.MeshStandardMaterial({ color: "#ede4d4" });
  const glass = new THREE.MeshStandardMaterial({ color: "#92afbf", transparent: true, opacity: 0.4 });
  const materials = createTranslucentMaterials(0.82);
  try {
    const result = materials.forMesh([wall, glass]);
    assert.ok(Array.isArray(result));
    const [fadedWall, fadedGlass] = result as THREE.MeshStandardMaterial[];
    assert.notEqual(fadedWall, wall);
    assert.notEqual(fadedGlass, glass);
    assert.equal(fadedWall.color.getHex(), wall.color.getHex());
    assert.equal(fadedGlass.color.getHex(), glass.color.getHex());
    assert.equal(fadedWall.opacity, 0.82);
    assert.equal(fadedGlass.opacity, 0.4);
    assert.equal(fadedWall.depthWrite, false);
    assert.equal(fadedWall.transparent, true);
    assert.equal(materials.forMesh(wall), fadedWall);
    const occupied = materials.forMesh(wall, "#e8cd00") as THREE.MeshStandardMaterial;
    const available = materials.forMesh(wall, "#16893a") as THREE.MeshStandardMaterial;
    assert.notEqual(occupied.color.getHex(), available.color.getHex());
    assert.notEqual(occupied.color.getHex(), fadedWall.color.getHex());
    assert.equal(occupied.opacity, fadedWall.opacity);
    assert.equal(materials.forMesh(wall, "#e8cd00"), occupied);
    assert.equal(wall.opacity, 1);
    assert.equal(wall.transparent, false);
    assert.equal(wall.depthWrite, true);
  } finally {
    materials.dispose();
    wall.dispose();
    glass.dispose();
  }
});

function scene(id: string, modelUrl: string | null = "/api/files/twin-tower"): SceneData {
  const floor = { id: id + "-floor", buildingId: id, name: "Floor 1", level: 1, type: "Residential" };
  const unit: SceneUnit = {
    id: id + "-unit", buildingId: id, floorId: floor.id, buildingName: id, floorName: floor.name,
    unitNumber: id + "-101", status: "Available", type: "Studio", size: 500, bedrooms: 1, bathrooms: 1, monthlyFee: "0",
    isServiceApartment: false, isOffice: false, layout: { x: 0, y: 0, w: 1, d: 1 },
    residents: [], bills: [], totalDue: "0", maintenance: [], complaints: [], panoramas: [],
    flags: { unpaid: 0, overdue: false, maintenance: 0, urgent: false, complaints: 0 },
  };
  return {
    building: { id, code: id, name: id, layoutCols: 10, layoutRows: 2, floorHeight: 3, modelScale: 1,
      modelKind: "building", modelOverlay: null, modelUrl, modelFileName: modelUrl ? "twin.gltf" : null, panoramas: [] },
    floors: [floor], units: [unit], summary: {},
  };
}

function combined(...scenes: SceneData[]): SceneData {
  return { building: { ...scenes[0].building, id: "all", modelUrl: null }, buildings: scenes.map((s) => s.building),
    floors: scenes.flatMap((s) => s.floors), units: scenes.flatMap((s) => s.units), summary: {} };
}

test("status-coloured glazing follows the perimeter and leaves filtered bays empty", () => {
  const rooms: InteriorVolume[] = [];
  for (const x of [-4, 0, 4]) {
    for (const z of [-4, 0, 4]) {
      const status = z === 4 ? "Available" : x === 0 && z === 0 ? "Reserved" : "Occupied";
      const unit = { ...scene(`${x}:${z}`).units[0], status };
      rooms.push({ unit, position: [x, 1.5, z], size: [4, 3, 4] });
    }
  }
  const panes = statusGlazing(rooms, ["Available", "Occupied", "Reserved"]);
  assert.equal(panes.length, 12);
  assert.ok(panes.every((pane) => pane.status !== "Reserved"));
  const front = panes.filter((pane) => pane.rotation === 0);
  assert.equal(front.length, 3);
  assert.ok(front.every((pane) => pane.status === "Available" && pane.position[2] > 6));
  assert.deepEqual(statusGlazing(rooms, ["Occupied"]), panes.filter((pane) => pane.status === "Occupied"));
});

test("All Buildings enables model mode when any constituent building has a model", () => {
  assert.equal(hasSceneModels(combined(scene("A", null), scene("B"))), true);
  assert.equal(hasSceneModels(combined(scene("A", null), scene("B", null))), false);
  assert.equal(hasSceneModels(undefined), false);
});

test("combined scenes retain their own floor, unit and model settings", () => {
  const a = scene("A"), b = scene("B", "/api/files/other");
  b.building.floorHeight = 4;
  const parts = splitBuildingScenes(combined(a, b));
  assert.deepEqual(parts.map((s) => s.units.map((u) => u.unitNumber)), [["A-101"], ["B-101"]]);
  assert.deepEqual(parts.map((s) => s.floors[0].buildingId), ["A", "B"]);
  assert.equal(parts[1].building.floorHeight, 4);
  assert.equal(parts[1].building.modelUrl, "/api/files/other");
  const invalidCrossLink = { ...b.units[0], floorId: a.floors[0].id };
  const crossLinked = combined(a, { ...b, units: [invalidCrossLink] });
  assert.deepEqual(splitBuildingScenes(crossLinked)[0].units.map((u) => u.id), [a.units[0].id]);
});

test("left and right tower mappings share one physical model without mixing units", () => {
  const a = scene("A"), b = scene("B");
  a.building.modelOverlay = towerFootprint(DEFAULT_OVERLAY, "left");
  b.building.modelOverlay = towerFootprint(DEFAULT_OVERLAY, "right");
  const groups = groupBuildingScenes(splitBuildingScenes(combined(a, b)), "model");
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].scenes.map((s) => s.units[0].unitNumber), ["A-101", "B-101"]);
  const left = a.building.modelOverlay, right = b.building.modelOverlay;
  assert.ok(1 - left.right < right.left, "The central gap must not receive unit zones");
  assert.equal(groupBuildingScenes([a, b], "blocks").length, 2);
});

test("identical templates and models with overlapping footprints remain separate buildings", () => {
  const a = scene("A"), b = scene("B");
  assert.equal(groupBuildingScenes([a, b], "model").length, 2);
  a.building.modelOverlay = { ...DEFAULT_OVERLAY };
  b.building.modelOverlay = { ...DEFAULT_OVERLAY };
  assert.equal(groupBuildingScenes([a, b], "model").length, 2);
  a.building.modelKind = b.building.modelKind = "unit";
  a.building.modelOverlay = towerFootprint(DEFAULT_OVERLAY, "left");
  b.building.modelOverlay = towerFootprint(DEFAULT_OVERLAY, "right");
  assert.equal(groupBuildingScenes([a, b], "model").length, 2);
});

test("the site view renders one physical model even when towers uploaded separate copies", () => {
  const a = scene("A", "/api/files/copy-a"), b = scene("B", "/api/files/copy-b");
  const groups = groupBuildingScenes([a, b], "model", a.building);
  assert.equal(groups.length, 1, "Do not render the twin-tower model twice");
  assert.deepEqual(groups[0].scenes.map((s) => s.building.modelUrl), [a.building.modelUrl, a.building.modelUrl]);
  const parts = assignTowerFootprints(groups[0].scenes, { ...DEFAULT_OVERLAY, bottom: 0.1, top: 0.95 });
  const [left, right] = parts.map((s) => s.building.modelOverlay!);
  assert.ok(1 - left.right < right.left);
  assert.equal(left.bottom, 0.1);
  assert.equal(right.top, 0.95);
  assert.deepEqual(parts.map((s) => s.units[0].unitNumber), ["A-101", "B-101"]);
  assert.equal(a.building.modelOverlay, null, "Auto placement must not overwrite saved building settings");
});

test("manual tower footprints and different vertical bands remain intact", () => {
  const a = scene("A"), b = scene("B");
  a.building.modelOverlay = { ...towerFootprint(DEFAULT_OVERLAY, "left"), bottom: 0.15, top: 0.8 };
  b.building.modelOverlay = { ...towerFootprint(DEFAULT_OVERLAY, "right"), bottom: 0.2, top: 0.9 };
  assert.equal(assignTowerFootprints([a, b], DEFAULT_OVERLAY)[0].building.modelOverlay, a.building.modelOverlay);
  assert.equal(assignTowerFootprints([a, b], DEFAULT_OVERLAY)[1].building.modelOverlay, b.building.modelOverlay);
});

test("models and block fallbacks are spaced using their measured widths", () => {
  const groups = groupBuildingScenes([scene("A"), scene("B", null)], "model");
  const layout = arrangeSceneGroups(groups, { A: 20, B: 40 });
  const firstRight = layout[0].x + layout[0].width / 2;
  const secondLeft = layout[1].x - layout[1].width / 2;
  assert.equal(secondLeft - firstRight, 12);
  assert.equal(layout[0].x - layout[0].width / 2, -(layout[1].x + layout[1].width / 2));
});

test("vertical alignment changes the units without changing the model scale", () => {
  const a = scene("A");
  const before = modelScaleForScenes([a], 100, DEFAULT_OVERLAY);
  const overlay = { ...DEFAULT_OVERLAY, bottom: 0.2, top: 0.9 };
  a.building.modelOverlay = overlay;
  const after = modelScaleForScenes([a], 100, DEFAULT_OVERLAY);
  assert.equal(after, before);
  const base = overlay.bottom * 100 * after;
  const height = zoneStoreyHeight(100, after, overlay, 20);
  assert.ok(Math.abs(base + height * 20 - overlay.top * 100 * after) < 1e-10);
  assert.equal(zoneStoreyHeight(100, after * 2, overlay, 20), height * 2);
});

test("server validation accepts individual tower regions and rejects inverted footprints", () => {
  const schema = propertyResources.buildings.schema.partial();
  assert.equal(schema.safeParse({ modelOverlay: towerFootprint(DEFAULT_OVERLAY, "left") }).success, true);
  assert.equal(schema.safeParse({ modelOverlay: towerFootprint(DEFAULT_OVERLAY, "right") }).success, true);
  for (const patch of [{ left: 0.6, right: 0.6 }, { front: 0.5, back: 0.5 }, { bottom: 0.8, top: 0.2 }]) {
    assert.equal(schema.safeParse({ modelOverlay: { ...DEFAULT_OVERLAY, ...patch } }).success, false);
  }
  assert.equal(schema.safeParse({ modelOverlay: null }).success, true);
});

test("a low podium roof does not compress all residential floors into the bottom of the model", () => {
  const root = new THREE.Group();
  const material = new THREE.MeshBasicMaterial();
  for (const [name, y, height] of [["podium", 2, 4], ["podium_roof", 8, 2], ["tower", 44, 80], ["tower_roof", 85, 2]] as const) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, height, 20), material);
    mesh.name = name;
    mesh.position.y = y;
    root.add(mesh);
  }
  const band = detectFloorBand(root);
  assert.ok(band.top > 0.9, "Use the tower roof, rather than the low podium roof");
  assert.ok(band.bottom > 0 && band.bottom < 0.2);
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  material.dispose();
});

test("triangle sections find the real gap between towers above a common podium", () => {
  const root = new THREE.Group();
  const material = new THREE.MeshBasicMaterial();
  for (const [name, x, z, w, h, d, y] of [
    ["podium", 0, 0, 50, 6, 24, 3], ["left", -15, 0, 16, 80, 18, 46], ["right", 15, 0, 16, 80, 18, 46],
  ] as const) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.name = name; mesh.position.set(x, y, z); root.add(mesh);
  }
  const regions = detectTowerFootprints(root, 2, { bottom: 0.07, top: 1 });
  assert.equal(regions.length, 2);
  assert.ok(1 - regions[0].right < 0.4, "Left units must stop before the middle gap");
  assert.ok(regions[1].left > 0.6, "Right units must begin after the middle gap");
  const a = scene("A"), b = scene("B");
  const assigned = assignTowerFootprints([a, b], DEFAULT_OVERLAY, regions);
  assert.equal(assigned[0].building.modelOverlay!.right, regions[0].right);
  assert.equal(assigned[1].building.modelOverlay!.left, regions[1].left);
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  material.dispose();
});

test("tower detection also works when the exporter joins both towers into one mesh", () => {
  const material = new THREE.MeshBasicMaterial();
  const left = new THREE.BoxGeometry(16, 80, 18).translate(-15, 43, 0);
  const right = new THREE.BoxGeometry(16, 80, 18).translate(15, 43, 0);
  const geometry = mergeGeometries([left, right]);
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry, material));
  const regions = detectTowerFootprints(root, 2, { bottom: 0, top: 1 });
  assert.equal(regions.length, 2);
  const a = autoTowerOverlay(DEFAULT_OVERLAY, 0, 2, regions);
  const b = autoTowerOverlay(DEFAULT_OVERLAY, 1, 2, regions);
  assert.ok(1 - a.right < b.left, "Individual and combined views must use the same tower slots");
  assert.equal(a.bottom, DEFAULT_OVERLAY.bottom);
  geometry.dispose(); left.dispose(); right.dispose(); material.dispose();
});

test("rotated floor layouts remain inside each selected tower footprint", () => {
  for (const rotation of [0, 90, 180, 270] as const) {
    const rect = gridToFootprint({ x: 1, y: 0, w: 2, d: 1 }, 10, 2, rotation);
    assert.ok(rect.x0 >= 0 && rect.x1 <= 1 && rect.x0 < rect.x1);
    assert.ok(rect.z0 >= 0 && rect.z1 <= 1 && rect.z0 < rect.z1);
  }
});
