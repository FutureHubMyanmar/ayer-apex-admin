import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { propertyResources } from "../src/lib/server/resources/property";
import { apartmentCameraFrame, apartmentPreviewModel, apartmentRoomBounds, apartmentRoomFootprint, STANDARD_APARTMENT_MODEL_URL, unitDetailModelUrl } from "../src/components/three/apartment-model";
import { isApartmentGlb } from "../src/lib/server/unit-interior-glb";
import { matchModelTowers, readModelTowers } from "../src/components/three/model-layout";
import { createTranslucentMaterials, curtainWallSides, detectFloorBand, detectTowerFootprints, floorDividerGeometry, floorDividerSlab } from "../src/components/three/template";
import { arrangeSceneGroups, assignTowerFootprints, autoTowerOverlay, gridToFootprint, groupBuildingScenes, hasSceneModels, modelScaleForScenes, splitBuildingScenes, statusGlazing, towerFootprint, zoneStoreyHeight, type InteriorVolume } from "../src/components/three/scene-layout";
import { DEFAULT_OVERLAY, type SceneData, type SceneUnit } from "../src/components/three/types";
import { createInteriorPlan } from "../src/components/three/unit-interior-plan";
import { isPenthouse } from "../src/components/three/penthouse-plan";
import { residencePlan } from "../src/components/three/residence-plan";

test("every apartment matches its architectural code and presentation in the tower GLB", () => {
  const model = readFileSync(new URL("../public/condo/max-residence-towers-plan.glb", import.meta.url));
  const scene = JSON.parse(model.toString("utf8", 20, 20 + model.readUInt32LE(12)));
  const counts = { "07": 0, "11": 0, penthouse: 0 };
  for (const { extras } of scene.nodes) {
    if (!extras?.unitNumber || !extras.architectLayout) continue;
    const unit = { unitNumber: extras.unitNumber, type: "-", isOffice: false };
    const plan = residencePlan(unit, extras.level);
    if (isPenthouse(unit)) {
      assert.equal(plan, null);
      counts.penthouse++;
      continue;
    }
    assert.ok(plan, unit.unitNumber);
    assert.equal(plan.code, extras.architectLayout, unit.unitNumber);
    assert.equal(plan.sample === "07" ? "TA-2F" : "TA-3C", extras.activeView, unit.unitNumber);
    assert.ok(plan.bounds);
    counts[plan.sample]++;
  }
  assert.deepEqual(counts, { "07": 308, "11": 122, penthouse: 4 });
});

test("architectural sheets exclude offices, unknown stacks and mismatched floors", () => {
  const lookup = (unitNumber: string, floor?: number, isOffice = false) =>
    residencePlan({ unitNumber, type: "-", isOffice }, floor);
  assert.equal(lookup("A-407")?.sheet, "09");
  assert.equal(lookup("Unit B_2211")?.sheet, "10");
  assert.equal(lookup("B-2306")?.sheet, "11");
  assert.equal(lookup("A-23-TA-JP3")?.sample, "11");
  for (const id of ["A-307", "B-2305", "A-2307", "B-2411", "B-23-TA-JP1", "A-412", "C-411"]) {
    assert.equal(lookup(id), null, id);
  }
  assert.equal(lookup("A-411", 5), null);
  assert.equal(lookup("A-411", 4, true), null);
});

test("all four penthouses in the tower model open the furnished viewer even without a unit type", () => {
  for (const unitNumber of [
    "A-24-LUXURY-PENTHOUSE", "B-24-TB-PENTHOUSE-01", "B-24-TB-PENTHOUSE-02", "B-24-TB-PENTHOUSE-03",
  ]) {
    const unit = { unitNumber, type: "-", isOffice: false, interiorModelUrl: "/api/files/custom" };
    assert.ok(isPenthouse(unit), unitNumber);
  }
});

test("penthouse types use the duplex regardless of floor without affecting other units", () => {
  const unit = { unitNumber: "A-401", type: "Penthouse", isOffice: false };
  for (const type of ["Penthouse", "Luxury Penthouse", "Duplex Penthouse", "PH-DUPLEX", "ပင့်ဟောက်စ်"]) {
    assert.ok(isPenthouse({ ...unit, type }), type);
  }
  assert.equal(isPenthouse({ ...unit, isOffice: true }), false);
  assert.equal(isPenthouse({ ...unit, type: "3 Bedroom", unitNumber: "B-2401" }), false);
  assert.equal(isPenthouse({ ...unit, type: "Duplex" }), false);
});

test("Unit 07 camera frames the furnished rooms in the displayed apartment coordinates", () => {
  const model = new THREE.Box3(new THREE.Vector3(-5, -1.6, -5), new THREE.Vector3(5, 1.6, 5));
  const rooms = [
    ["living", [new THREE.Vector3(-2.5, 0, 2.5), new THREE.Vector3(4, 0, 4)]],
    ["bedroom-1", [new THREE.Vector3(-3.3, 0, -3.1)]],
    ["bedroom-2", [new THREE.Vector3(3.3, 0, -3.1)]],
  ] as const;
  for (const [id, features] of rooms) {
    const footprint = apartmentRoomFootprint(STANDARD_APARTMENT_MODEL_URL, id);
    assert.ok(footprint, id);
    const focus = apartmentRoomBounds(model, footprint);
    assert.ok(model.containsBox(focus), id);
    for (const feature of features) assert.ok(focus.containsPoint(feature), id);
  }
  assert.equal(apartmentRoomFootprint(STANDARD_APARTMENT_MODEL_URL, "bathroom-1"), undefined);
  assert.equal(apartmentRoomFootprint("/condo/custom.glb", "bedroom-1"), undefined);
});

test("a one-bedroom unit keeps its GLB when a listed room has no mapped position", () => {
  const unit = { layout: null, bedrooms: 1, bathrooms: 1, type: "1 Bedroom", isOffice: false };
  const { rooms } = createInteriorPlan(unit);
  assert.deepEqual(rooms.map(({ id }) => id), ["living", "bedroom-1", "bathroom-1"]);
  const model = apartmentPreviewModel(STANDARD_APARTMENT_MODEL_URL, null);
  assert.equal(model, STANDARD_APARTMENT_MODEL_URL);
  assert.equal(apartmentRoomFootprint(model, rooms[2].id), undefined);
  assert.equal(apartmentPreviewModel("/condo/uploaded-apartment.glb", null), "/condo/uploaded-apartment.glb");
  assert.equal(apartmentPreviewModel(STANDARD_APARTMENT_MODEL_URL, STANDARD_APARTMENT_MODEL_URL), null);
});

test("a unit assignment takes priority and clearing it restores the configured default", () => {
  const assigned = "/api/files/assigned";
  const building = "/api/files/building-apartment";
  assert.equal(unitDetailModelUrl(assigned, 6, building), assigned);
  assert.equal(unitDetailModelUrl(assigned, 24, building), assigned);
  assert.equal(unitDetailModelUrl(null, 6, building), STANDARD_APARTMENT_MODEL_URL);
  assert.equal(unitDetailModelUrl(null, 24, building), building);
  assert.equal(unitDetailModelUrl(null, 24), null);
});

test("apartment uploads accept a standalone GLB and reject malformed or linked assets", () => {
  const model = readFileSync(new URL("../public" + STANDARD_APARTMENT_MODEL_URL, import.meta.url));
  assert.equal(isApartmentGlb(model), true);
  assert.equal(isApartmentGlb(model.subarray(0, 40)), false);
  assert.equal(isApartmentGlb(Buffer.from("not a GLB")), false);

  const json = JSON.stringify({ asset: { version: "2.0" }, images: [{ uri: "texture.png" }] });
  const manifest = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4));
  const header = Buffer.alloc(20);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(header.length + manifest.length, 8);
  header.writeUInt32LE(manifest.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  assert.equal(isApartmentGlb(Buffer.concat([header, manifest])), false);
});

test("Explore rooms centers and zooms into the primary bedroom in landscape and portrait", () => {
  const overview = new THREE.Box3(new THREE.Vector3(-5, -1.6, -5), new THREE.Vector3(5, 1.6, 5));
  const footprint = apartmentRoomFootprint(STANDARD_APARTMENT_MODEL_URL, "bedroom-1");
  assert.ok(footprint);
  const room = apartmentRoomBounds(overview, footprint);
  for (const aspect of [0.7, 1.8]) {
    const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 150);
    camera.position.set(8, 13, 15);
    camera.lookAt(overview.getCenter(new THREE.Vector3()));
    const originalDirection = camera.getWorldDirection(new THREE.Vector3());
    const full = apartmentCameraFrame(camera, overview, null);
    const { position, target } = apartmentCameraFrame(camera, overview, room);
    assert.deepEqual(full.target, overview.getCenter(new THREE.Vector3()));
    assert.deepEqual(target, room.getCenter(new THREE.Vector3()));
    assert.ok(position.distanceTo(target) < full.position.distanceTo(full.target) * 0.8, `zoom at aspect ${aspect}`);
    camera.position.copy(position);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    assert.ok(camera.getWorldDirection(new THREE.Vector3()).distanceTo(originalDirection) < 1e-6);
    for (const x of [room.min.x, room.max.x]) {
      for (const y of [room.min.y, room.max.y]) {
        for (const z of [room.min.z, room.max.z]) {
          const projected = new THREE.Vector3(x, y, z).project(camera);
          assert.ok(Math.abs(projected.x) < 0.91 && Math.abs(projected.y) < 0.91, `${aspect}: ${x},${y},${z}`);
        }
      }
    }
  }
});

test("the curtain wall keeps its sides and leaves the podium deck plane to the slab", () => {
  const closed = new THREE.BoxGeometry(92, 10.5, 52);
  const sides = curtainWallSides(closed);
  assert.equal(closed.index?.count, 36);
  assert.equal(sides?.index?.count, 24);
  assert.ok(sides?.hasAttribute("uv"));
  sides?.dispose();
  closed.dispose();
});

test("floor dividers extend past the facade and leave the slab surface open", () => {
  const slab = new THREE.BoxGeometry(24, 0.26, 12);
  const floor = new THREE.Group();
  const structure = new THREE.Mesh(slab, new THREE.MeshBasicMaterial());
  structure.name = "Traced_structural_floor_plate_17";
  floor.add(structure);
  assert.equal(floorDividerSlab(floor), structure);
  const divider = floorDividerGeometry(structure.geometry);
  try {
    assert.ok(divider?.boundingBox);
    assert.equal(divider.getAttribute("position").count, 24);
    assert.ok(divider.boundingBox.max.x > 12.25 && divider.boundingBox.min.z < -6.25);
    assert.ok(divider.boundingBox.max.y - divider.boundingBox.min.y > 0.39);
    assert.equal(slab.getAttribute("position").getX(0), 12);
  } finally {
    slab.dispose();
    structure.material.dispose();
    divider?.dispose();
  }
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

test("authored unit walls and floors keep their status tint with a little of the original finish", () => {
  const wall = new THREE.MeshStandardMaterial({ color: "#c7bbaa" });
  const floor = new THREE.MeshStandardMaterial({ color: "#af967c" });
  const rooms = createTranslucentMaterials(0.76, 0.9);
  try {
    const statusColor = "#2f9e44";
    const status = new THREE.Color(statusColor);
    for (const finish of [wall, floor]) {
      const tinted = rooms.forMesh(finish, statusColor) as THREE.MeshBasicMaterial;
      assert.ok(tinted.isMeshBasicMaterial);
      assert.equal(tinted.color.getHex(), finish.color.clone().lerp(status, 0.9).getHex());
      assert.equal(tinted.toneMapped, false);
      assert.equal(tinted.opacity, 0.76);
      assert.equal(rooms.forMesh(finish, statusColor), tinted);
    }
  } finally {
    rooms.dispose();
    wall.dispose();
    floor.dispose();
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

test("modeled unit metadata matches the saved tower and level without shifting records from other floors", () => {
  const root = new THREE.Group();
  const tower = new THREE.Group();
  tower.userData = { tower: "A", residentialLevels: [23, 25] };
  root.add(tower);
  for (const level of [23, 24]) {
    const floor = new THREE.Group();
    floor.userData = { level, unitCount: 1 };
    const section = new THREE.Group();
    const unit = new THREE.Group();
    unit.name = `A-${level}01 Residence`;
    unit.userData = { tower: "A", level, unitNumber: `A-${level}01`, upperLevel: level === 24 ? 25 : null };
    tower.add(floor);
    floor.add(section);
    section.add(unit);
  }
  const upper = new THREE.Group();
  upper.userData = { level: 25, unitCount: 0, continuationOf: 24 };
  const upperSection = new THREE.Group();
  const upperUnit = new THREE.Group();
  upperUnit.userData = { tower: "A", level: 25, unitRef: "A-2401" };
  tower.add(upper);
  upper.add(upperSection);
  upperSection.add(upperUnit);
  const a = scene("a");
  a.building.name = "Tower A";
  a.floors.push(
    { ...a.floors[0], id: "a-23", level: 23, name: "Floor 23" },
    { ...a.floors[0], id: "a-24", level: 24, name: "Floor 24" },
  );
  a.units[0].unitNumber = "A-2301";
  a.units.push({ ...a.units[0], id: "a-2401", unitNumber: "A-2401", floorId: "a-24" });
  const [matched] = matchModelTowers(readModelTowers(root), [a]);
  assert.deepEqual(matched.floors.map(({ level, filterId }) => [level, filterId]), [[23, "a-23"], [24, "a-24"], [25, "model-floor:A:25"]]);
  assert.deepEqual(matched.floors.map(({ matches }) => [...matches.values()].map(({ id }) => id)), [[], ["a-2401"], ["a-2401"]]);
});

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
