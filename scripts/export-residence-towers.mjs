import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  BoxGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial,
  Quaternion, Scene, Vector3,
} from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const scene = new Scene();
scene.name = "MAX Residence";
scene.userData = { units: "meters", design: "Schematic tower layout", unitSource: "Sky Haven Residential 3D View Register" };
const register = JSON.parse(await readFile(new URL("./data/sky-haven-residence-register.json", import.meta.url), "utf8"));

const concrete = new MeshStandardMaterial({ name: "Warm limestone concrete", color: 0xb4a89a, roughness: 0.73 });
const darkMetal = new MeshStandardMaterial({ name: "Charcoal aluminum", color: 0x2b3337, roughness: 0.66, metalness: 0.25 });
const soffit = new MeshStandardMaterial({ name: "Bronze soffit", color: 0x80583a, roughness: 0.69 });
const aluminum = new MeshStandardMaterial({ name: "Champagne aluminum", color: 0xad8e68, roughness: 0.53, metalness: 0.29 });
const glass = [
  new MeshStandardMaterial({ name: "Blue-gray glass", color: 0x4c646f, metalness: 0.22, roughness: 0.36, transparent: true, opacity: 0.20, depthWrite: false }),
  new MeshStandardMaterial({ name: "Reflective glass", color: 0x657983, metalness: 0.22, roughness: 0.34, transparent: true, opacity: 0.26, depthWrite: false }),
  new MeshStandardMaterial({ name: "Warm window", color: 0xcaaa7e, emissive: 0xffad53, emissiveIntensity: 0.22, roughness: 0.43, transparent: true, opacity: 0.30, depthWrite: false }),
];
const railing = new MeshStandardMaterial({
  name: "Tinted balcony glass", color: 0x75939e, transparent: true, opacity: 0.4, roughness: 0.31,
});
const wall = new MeshStandardMaterial({ name: "Interior wall", color: 0xd6cbb8, roughness: 0.82 });
const oak = new MeshStandardMaterial({ name: "Oak floor", color: 0x9f6e43, roughness: 0.63 });
const walnut = new MeshStandardMaterial({ name: "Walnut stair treads", color: 0x624133, roughness: 0.63 });
const tile = new MeshStandardMaterial({ name: "Lobby stone tile", color: 0x807e74, roughness: 0.82 });
const water = new MeshStandardMaterial({ name: "Pool water", color: 0x327c88, roughness: 0.25, metalness: 0.2 });
const leaves = new MeshStandardMaterial({ name: "Landscape planting", color: 0x415c37, roughness: 0.88 });

const boxGeometry = new BoxGeometry(1, 1, 1);
const planterGeometry = new IcosahedronGeometry(1, 1);
boxGeometry.deleteAttribute("uv");
planterGeometry.deleteAttribute("uv");
const facadeTemplates = new Map();
const apartmentTemplates = new Map();
const up = new Vector3(0, 1, 0);
const residentialHeight = 3.5;
const podiumHeight = 10.8;
const level23Height = 3.65;
const lowerPenthouseHeight = 3.6;
const upperPenthouseHeight = 3.35;
const areaSum = (units) => units.reduce((sum, unit) => sum + unit.levelAreaM2, 0);

function group(parent, name, extras = {}) {
  const node = new Group();
  node.name = name;
  node.userData = extras;
  parent.add(node);
  return node;
}

// Batch boxes by material inside each selectable group.
class Parts {
  constructor() {
    this.materials = new Map();
  }

  add(material, geometry) {
    if (!this.materials.has(material)) this.materials.set(material, []);
    this.materials.get(material).push(geometry);
  }

  box(material, x0, y0, z0, x1, y1, z1) {
    this.add(material, boxGeometry.clone()
      .scale(x1 - x0, y1 - y0, z1 - z0)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }

  bar(material, start, end, thickness) {
    const a = new Vector3(...start);
    const b = new Vector3(...end);
    const direction = b.clone().sub(a);
    const rotation = new Quaternion().setFromUnitVectors(up, direction.clone().normalize());
    const center = a.lerp(b, 0.5);
    this.add(material, boxGeometry.clone().scale(thickness, direction.length(), thickness)
      .applyQuaternion(rotation).translate(center.x, center.y, center.z));
  }

  plant(x, y, z, radius) {
    this.box(soffit, x - radius, y, z - radius * 0.5, x + radius, y + 0.28, z + radius * 0.5);
    for (const offset of [-0.65, 0, 0.65]) {
      this.add(leaves, planterGeometry.clone().scale(radius * 0.52, radius * 0.59, radius * 0.45)
        .translate(x + offset * radius, y + 0.28 + radius * 0.37, z));
    }
  }

  attach(node) {
    for (const [material, pieces] of this.materials) {
      const mesh = new Mesh(mergeGeometries(pieces), material);
      mesh.name = material.name;
      node.add(mesh);
    }
  }
}

function glassEdge(parts, x0, x1, z0, z1, y, front, sides = true) {
  const z = front ? z1 - 0.1 : z0;
  parts.box(railing, x0, y + 0.1, z, x1, y + 0.94, z + 0.1);
  parts.box(darkMetal, x0, y + 0.94, z - 0.025, x1, y + 1, z + 0.125);
  if (sides) {
    for (const x of [x0, x1 - 0.1]) {
      parts.box(railing, x, y + 0.1, z0, x + 0.1, y + 0.94, z1);
      parts.box(darkMetal, x - 0.025, y + 0.94, z0, x + 0.125, y + 1, z1);
    }
  }
}

function windowWall(parts, left, right, y, height, z, panes, phase) {
  parts.box(darkMetal, left, y, z - 0.06, right, y + 0.18, z + 0.06);
  parts.box(darkMetal, left, y + height - 0.16, z - 0.06, right, y + height, z + 0.06);
  const width = (right - left) / panes;
  for (let i = 0; i < panes; i++) {
    const x = left + i * width;
    const shade = ((i * 7 + phase * 11) % 17 + 17) % 17;
    const finish = shade < 5 ? glass[2] : glass[shade % 2];
    parts.box(finish, x + 0.035, y + 0.18, z - 0.02, x + width - 0.035, y + height - 0.16, z + 0.02);
    parts.box(darkMetal, x - 0.045, y, z - 0.07, x + 0.045, y + height, z + 0.07);
  }
  parts.box(darkMetal, right - 0.045, y, z - 0.07, right + 0.045, y + height, z + 0.07);
}

function frontFacade(section, halfWidth, halfDepth, height, phase, withFins) {
  const parts = new Parts();
  const balconyWidth = halfWidth + 1.15;
  const balconyDepth = halfDepth + 1.35;
  parts.box(concrete, -balconyWidth, -0.3, -balconyDepth, balconyWidth, 0, balconyDepth);
  parts.box(soffit, -balconyWidth + 0.18, -0.32, -balconyDepth + 0.22,
    balconyWidth - 0.18, -0.29, balconyDepth - 0.22);
  glassEdge(parts, -balconyWidth + 0.1, balconyWidth - 0.1, -balconyDepth + 0.1, balconyDepth - 0.1, 0, true);
  glassEdge(parts, -balconyWidth + 0.1, balconyWidth - 0.1, -balconyDepth + 0.1, balconyDepth - 0.1, 0, false, false);

  for (const direction of [-1, 1]) {
    const width = 2 * halfWidth;
    const bays = [-halfWidth + 0.23, -halfWidth + width * 0.31, -halfWidth + width * 0.69, halfWidth - 0.23];
    for (let index = 0; index < bays.length - 1; index++) {
      windowWall(parts, bays[index] + 0.22, bays[index + 1] - 0.22, 0.05, height - 0.36,
        direction * halfDepth, index === 1 ? 6 : 5, phase + index + direction);
    }
    for (const x of bays) {
      const z = direction * (halfDepth + 0.16);
      parts.box(concrete, x - 0.24, 0, z - 0.34, x + 0.24, height, z + 0.34);
    }
    if (withFins) {
      const x = bays[2] - 1.25;
      const z = direction * (halfDepth + 0.14);
      for (let i = 0; i < 6; i++) {
        parts.box(darkMetal, x + i * 0.15, 0.05, z - 0.18, x + i * 0.15 + 0.06, height - 0.3, z + 0.18);
      }
    }
  }
  parts.attach(group(section, "Balconies and front glazing"));

  for (const direction of [-1, 1]) {
    const side = group(section, direction < 0 ? "West glazing" : "East glazing");
    side.position.x = direction * halfWidth;
    side.rotation.y = Math.PI / 2;
    const sideParts = new Parts();
    windowWall(sideParts, -halfDepth + 0.3, halfDepth - 0.3, 0.05, height - 0.36, 0, 12, phase + direction);
    for (const x of [-halfDepth + 0.16, 0, halfDepth - 0.16]) {
      sideParts.box(concrete, x - 0.21, 0, -0.18, x + 0.21, height, 0.18);
    }
    sideParts.attach(side);
  }
}

function apartmentShell(unit, width, depth, height, direction) {
  const parts = new Parts();
  const half = width / 2;
  const corridorFace = direction < 0 ? depth - 0.12 : 0;
  parts.box(oak, -half + 0.12, 0, 0.12, half - 0.12, 0.05, depth - 0.12);
  parts.box(wall, -half, 0, 0, -half + 0.11, height, depth);
  parts.box(wall, half - 0.11, 0, 0, half, height, depth);
  parts.box(wall, -half + 0.11, 0, corridorFace, -0.52, height, corridorFace + 0.12);
  parts.box(wall, 0.52, 0, corridorFace, half - 0.11, height, corridorFace + 0.12);
  parts.box(wall, -0.52, 2.26, corridorFace, 0.52, height, corridorFace + 0.12);
  parts.box(soffit, -0.52, 0, corridorFace - 0.025, -0.48, 2.26, corridorFace + 0.145);
  parts.box(soffit, 0.48, 0, corridorFace - 0.025, 0.52, 2.26, corridorFace + 0.145);
  parts.attach(unit);
}

function unitGroup(parent, entry) {
  const ordinary = /^Unit (\d{2})$/.exec(entry.label);
  const unitNumber = ordinary
    ? `${entry.tower}-${entry.level}${ordinary[1]}`
    : `${entry.tower}-${entry.level}-${entry.label.replaceAll(" ", "-")}`;
  return group(parent, `${unitNumber} ${entry.architectLayout}`, { ...entry, unitNumber });
}

function residentialFloor(tower, letter, level, y, halfWidth, halfDepth, height) {
  const entries = register.filter((unit) => unit.tower === letter && unit.level === level);
  const frontCount = level === 23 && letter === "B" ? 6 : Math.ceil(entries.length / 2);
  const front = entries.slice(0, frontCount);
  const back = entries.slice(frontCount);
  const depthAvailable = 2 * (halfDepth - 1.3);
  const frontDepth = depthAvailable * areaSum(front) / areaSum(entries);
  const corridorZ = halfDepth - frontDepth - 1.3;
  const floor = group(tower, `Level ${level}`, { level, unitCount: entries.length });
  floor.position.y = y;
  const circulation = new Parts();
  circulation.box(tile, -halfWidth, -0.025, corridorZ - 1.3, halfWidth, 0.055, corridorZ + 1.3);
  // This structural slab remains visible when the facade is hidden to inspect the plan.
  circulation.box(concrete, -halfWidth, -0.26, -halfDepth, halfWidth, -0.02, halfDepth);
  circulation.attach(group(floor, "Floor slab and circulation"));
  const units = group(floor, "Apartments");
  for (const [direction, row, depth] of [[1, front, frontDepth], [-1, back, depthAvailable - frontDepth]]) {
    const rowArea = areaSum(row);
    let x = -halfWidth;
    for (const entry of row) {
      const width = 2 * halfWidth * entry.levelAreaM2 / rowArea;
      const unit = unitGroup(units, entry);
      unit.position.set(x + width / 2, 0, direction > 0 ? corridorZ + 1.3 : -halfDepth);
      x += width;
      const key = [width, depth, height, direction].join("/");
      if (!apartmentTemplates.has(key)) {
        const template = new Group();
        apartmentShell(template, width, depth, height - 0.31, direction);
        apartmentTemplates.set(key, template);
      }
      for (const mesh of apartmentTemplates.get(key).children) unit.add(mesh.clone());
    }
  }
  const phase = (level + (letter === "B" ? 4 : 0)) % 7;
  const facadeKey = [halfWidth, halfDepth, height, phase].join("/");
  if (!facadeTemplates.has(facadeKey)) {
    const facade = new Group();
    facade.name = "Exterior facade";
    frontFacade(facade, halfWidth, halfDepth, height, phase, true);
    facadeTemplates.set(facadeKey, facade);
  }
  floor.add(facadeTemplates.get(facadeKey).clone());
  return floor;
}

function duplex(unit, upperUnit, x0, x1, z0, z1, separateEntry) {
  const opening = {
    x0: x0 + (x1 - x0) * 0.30 - 0.78,
    x1: x0 + (x1 - x0) * 0.30 + 0.78,
    z0: z0 + 2.3,
    z1: z0 + 7.9,
  };
  const lower = new Parts();
  lower.box(oak, x0 + 0.12, 0, z0 + 0.12, x1 - 0.12, 0.055, z1 - 0.12);
  for (const x of [x0, x1 - 0.12]) {
    lower.box(wall, x, 0, z0, x + 0.12, lowerPenthouseHeight - 0.24, z1);
  }
  if (separateEntry) {
    const mid = (x0 + x1) / 2;
    lower.box(wall, x0 + 0.12, 0, z0, mid - 0.58, lowerPenthouseHeight, z0 + 0.14);
    lower.box(wall, mid + 0.58, 0, z0, x1 - 0.12, lowerPenthouseHeight, z0 + 0.14);
    lower.box(wall, mid - 0.58, 2.3, z0, mid + 0.58, lowerPenthouseHeight, z0 + 0.14);
  }
  lower.attach(group(unit, "Lower level"));

  const upper = new Parts();
  for (const [left, back, right, front] of [
    [x0, z0, opening.x0, z1],
    [opening.x1, z0, x1, z1],
    [opening.x0, z0, opening.x1, opening.z0],
    [opening.x0, opening.z1, opening.x1, z1],
  ]) {
    upper.box(concrete, left, -0.24, back, right, -0.04, front);
    upper.box(oak, left, -0.04, back, right, 0, front);
  }
  for (const x of [x0, x1 - 0.12]) {
    upper.box(wall, x, 0, z0, x + 0.12, upperPenthouseHeight - 0.3, z1);
  }
  if (separateEntry) {
    upper.box(wall, x0 + 0.12, 0, z0, x1 - 0.12, upperPenthouseHeight - 0.3, z0 + 0.14);
  }
  upper.box(railing, opening.x0 - 0.055, 0.13, opening.z0, opening.x0, 0.91, opening.z1);
  upper.box(railing, opening.x1, 0.13, opening.z0, opening.x1 + 0.055, 0.91, opening.z1);
  upper.box(railing, opening.x0, 0.13, opening.z0 - 0.055, opening.x1, 0.91, opening.z0);
  upper.attach(group(upperUnit, "Upper slab with stair opening"));

  const stairs = new Parts();
  const treads = 20;
  const run = 0.3;
  const rise = lowerPenthouseHeight / treads;
  const start = opening.z1 - treads * run;
  const left = opening.x0 + 0.08;
  const right = opening.x1 - 0.08;
  for (let step = 1; step <= treads; step++) {
    const z = start + (step - 1) * run;
    const y = step * rise;
    stairs.box(walnut, left, y - 0.105, z, right, y, start + step * run);
    if (step % 3 === 1 || step === treads) {
      for (const side of [left + 0.045, right - 0.045]) {
        stairs.bar(aluminum, [side, y - 0.07, z + 0.15], [side, y + 0.92, z + 0.15], 0.047);
      }
    }
  }
  for (const x of [left + 0.045, right - 0.045]) {
    stairs.bar(darkMetal, [x, 0.06, start + 0.15], [x, lowerPenthouseHeight - 0.12, opening.z1 - 0.15], 0.1);
    stairs.bar(aluminum, [x, rise + 0.92, start + 0.15], [x, lowerPenthouseHeight + 0.92, opening.z1 - 0.15], 0.055);
  }
  stairs.attach(group(unit, "Internal staircase", {
    treads, fromLevel: unit.userData.level, toLevel: unit.userData.upperLevel,
    lowerElevation: 0, upperElevation: lowerPenthouseHeight,
  }));
}

function penthouseFloor(tower, letter, y) {
  const entries = register.filter((unit) => unit.tower === letter && unit.level === 24);
  const count = entries.length;
  const floor = group(tower, "Level 24", { level: 24, unitCount: count });
  floor.position.y = y;
  const upper = group(tower, "Level 25", { level: 25, unitCount: 0, continuationOf: 24 });
  upper.position.y = y + lowerPenthouseHeight;
  const halfWidth = 14.55;
  const halfDepth = 15.75;
  const units = group(floor, "Duplex penthouses");
  const upperUnits = group(upper, "Duplex upper levels");
  const floorArea = areaSum(entries);
  let x = -halfWidth;
  for (const entry of entries) {
    const width = 2 * halfWidth * entry.levelAreaM2 / floorArea;
    const unit = unitGroup(units, entry);
    unit.userData.internalStaircase = true;
    unit.userData.storeys = 2;
    const upperUnit = group(upperUnits, `${unit.userData.unitNumber} upper level`, {
      unitRef: unit.userData.unitNumber, tower: letter, level: entry.upperLevel, upperAreaM2: entry.upperAreaM2,
    });
    duplex(unit, upperUnit, x, x + width, count > 1 ? -halfDepth + 1.75 : -halfDepth, halfDepth, count > 1);
    x += width;
  }
  const circulation = new Parts();
  circulation.box(concrete, -halfWidth, -0.25, -halfDepth, halfWidth, -0.02, halfDepth);
  if (count > 1) circulation.box(tile, -halfWidth, 0, -halfDepth, halfWidth, 0.06, -halfDepth + 1.75);
  circulation.attach(group(floor, "Floor slab and circulation"));

  // Separate the upper facade from the slabs so the stair voids remain open.
  const facade = group(floor, "Penthouse exterior facade");
  frontFacade(group(facade, "Lower facade and terrace"), halfWidth, halfDepth, lowerPenthouseHeight, 7, false);
  const upperFacade = group(upper, "Upper facade");
  const exterior = new Parts();
  for (const direction of [-1, 1]) {
    windowWall(exterior, -halfWidth, halfWidth, 0, upperPenthouseHeight - 0.25, direction * halfDepth, count === 1 ? 14 : 15, 3 + direction);
    const side = group(upperFacade, direction < 0 ? "West glazing" : "East glazing");
    side.position.x = direction * halfWidth;
    side.rotation.y = Math.PI / 2;
    const endGlazing = new Parts();
    windowWall(endGlazing, -halfDepth, halfDepth, 0, upperPenthouseHeight - 0.25, 0, 12, 5 + direction);
    endGlazing.attach(side);
  }
  exterior.attach(upperFacade);

  const roof = new Parts();
  const roofBottom = upperPenthouseHeight - 0.25;
  roof.box(soffit, -halfWidth - 1.52, roofBottom, -halfDepth - 1.6, halfWidth + 1.52, roofBottom + 0.16, halfDepth + 1.6);
  roof.box(concrete, -halfWidth - 1.72, roofBottom + 0.16, -halfDepth - 1.8, halfWidth + 1.72, roofBottom + 0.58, halfDepth + 1.8);
  roof.box(darkMetal, -halfWidth - 1.75, roofBottom + 0.58, -halfDepth - 1.83, halfWidth + 1.75, roofBottom + 0.69, halfDepth + 1.83);
  for (const x of [-10, -5, 0, 5, 10]) {
    roof.plant(x, roofBottom + 0.69, -halfDepth + 2.5, 1.05);
  }
  roof.attach(group(upper, "Overhanging crown roof"));
  return floor;
}

function buildPodium() {
  const base = group(scene, "Podium levels 1–3 and skydeck", { levels: [1, 2, 3] });
  const podium = new Parts();
  podium.box(tile, -49.5, -0.22, -29.8, 49.5, 0, 31.8);
  for (const y of [0.25, 3.75, 7.25, podiumHeight]) {
    podium.box(concrete, -46.5, y - 0.32, -26.5, 46.5, y, 26.5);
  }
  for (const y of [0.25, 3.75, 7.25]) {
    for (const direction of [-1, 1]) {
      windowWall(podium, -45.9, 45.9, y, 3.2, direction * 25.95, 29, 4 + direction);
      const end = group(base, direction < 0 ? "Podium west glazing" : "Podium east glazing");
      end.position.set(direction * 45.9, y, 0);
      end.rotation.y = Math.PI / 2;
      const endParts = new Parts();
      windowWall(endParts, -25.95, 25.95, 0, 3.2, 0, 16, 4 + direction);
      endParts.attach(end);
    }
  }
  for (const x of [-44, -35, -26, -17, -8, 8, 17, 26, 35, 44]) {
    podium.box(concrete, x - 0.36, 0, -26.33, x + 0.36, podiumHeight, -25.45);
    podium.box(concrete, x - 0.36, 0, 25.45, x + 0.36, podiumHeight, 26.33);
    podium.plant(x, 0, 28.55, 1.4);
  }
  podium.box(concrete, -10.5, 4.08, 25.8, 10.5, 4.57, 31.35);
  podium.box(soffit, -10.2, 3.95, 25.8, 10.2, 4.08, 31.18);
  for (const x of [-9.2, 9.2]) {
    podium.box(concrete, x - 0.43, 0, 29.8, x + 0.43, 3.95, 30.66);
  }
  podium.box(tile, -6.6, podiumHeight, -14.2, 6.6, podiumHeight + 0.23, 14.2);
  podium.box(water, -6, podiumHeight + 0.23, -13.6, 6, podiumHeight + 0.30, 13.6);
  for (const z of [-21.5, 20.3]) {
    for (const x of [-39, -31, -23, -15, -5, 5, 15, 23, 31, 39]) {
      podium.plant(x, podiumHeight, z, 0.84);
    }
  }
  podium.attach(base);
}

function setbackTerrace(floor, halfWidth, halfDepth, insideWidth, insideDepth) {
  const terrace = new Parts();
  for (const [left, back, right, front] of [
    [-halfWidth, -halfDepth, -insideWidth, halfDepth],
    [insideWidth, -halfDepth, halfWidth, halfDepth],
    [-insideWidth, -halfDepth, insideWidth, -insideDepth],
    [-insideWidth, insideDepth, insideWidth, halfDepth],
  ]) {
    terrace.box(concrete, left, -0.24, back, right, -0.012, front);
  }
  glassEdge(terrace, -halfWidth + 0.1, halfWidth - 0.1, -halfDepth + 0.1, halfDepth - 0.1, -0.01, true);
  glassEdge(terrace, -halfWidth + 0.1, halfWidth - 0.1, -halfDepth + 0.1, halfDepth - 0.1, -0.01, false, false);
  for (const x of [-halfWidth + 1.0, halfWidth - 1.0]) {
    for (const z of [-halfDepth + 1.3, halfDepth - 1.3]) terrace.plant(x, -0.01, z, 0.74);
  }
  terrace.attach(group(floor, "Setback terrace"));
}

function buildTower(letter, x) {
  const tower = group(scene, `Tower ${letter}`, { tower: letter, residentialLevels: [4, 25] });
  tower.position.x = x;
  for (let level = 4; level <= 22; level++) {
    residentialFloor(tower, letter, level, podiumHeight + (level - 4) * residentialHeight,
      17.5, 19, residentialHeight);
  }
  const level23Y = podiumHeight + 19 * residentialHeight;
  const level23 = residentialFloor(tower, letter, 23, level23Y, 16.2, 17.6, level23Height);
  setbackTerrace(level23, 18.65, 20.35, 17.35, 18.95);
  const level24 = penthouseFloor(tower, letter, level23Y + level23Height);
  setbackTerrace(level24, 17.65, 19.35, 15.70, 17.10);
}

buildPodium();
buildTower("A", -26);
buildTower("B", 26);

// Three.js uses FileReader to unpack Blobs during binary export. Node supplies Blob.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const output = process.argv[2] ?? fileURLToPath(new URL("../public/condo/max-residence-towers-register.glb", import.meta.url));
const data = await new GLTFExporter().parseAsync(scene, { binary: true, trs: true });
await writeFile(output, Buffer.from(data));
console.log(`Exported ${output} (${data.byteLength.toLocaleString("en-US")} bytes)`);
