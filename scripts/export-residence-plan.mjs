import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  BoxGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Path, Scene, Shape, ShapeGeometry,
} from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  cores, crowns, facilities, ground, groundLevel, level3, parking, rectangle, stairs, terraces, typical, unitOutlines, upperVoids,
} from "./data/max-residence-architectural-plan.mjs";

const here = (name) => new URL(name, import.meta.url);
const register = JSON.parse(await readFile(here("./data/sky-haven-residence-register.json"), "utf8"));
const partitions = JSON.parse(await readFile(here("./data/max-residence-plan-partitions.json"), "utf8"));
const scene = new Scene();
scene.name = "MAX Residence architectural plan";
scene.userData = {
  source: "MAX RESIDENCE ARCHITECTURAL DESIGN PLAN",
  drawingScale: "Grid lines 1–24: 93.3 m",
  datumM: 17.9,
  units: "meters",
  residentialUnits: register.length,
};

const scale = 93.3 / 994;
const point = ([x, z]) => [(x - 842) * scale, (z - 565) * scale];
const materials = {
  concrete: new MeshStandardMaterial({ name: "Limestone architectural concrete", color: 0xbeb3a4, roughness: 0.75 }),
  frame: new MeshStandardMaterial({ name: "Bronze aluminum", color: 0x514942, metalness: 0.28, roughness: 0.52 }),
  glass: new MeshStandardMaterial({ name: "See-through exterior glazing", color: 0x79aebd, transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.36 }),
  wall: new MeshStandardMaterial({ name: "Interior partition", color: 0xc7bbaa, roughness: 0.82 }),
  floors: new MeshStandardMaterial({ name: "Residential floor finish", color: 0xaf967c, roughness: 0.75 }),
  office: new MeshStandardMaterial({ name: "Office floor finish", color: 0x9a8970, roughness: 0.75 }),
  stairs: new MeshStandardMaterial({ name: "Walnut stair tread", color: 0x674635, roughness: 0.62 }),
  water: new MeshStandardMaterial({ name: "Pool water", color: 0x3897a6, roughness: 0.30 }),
  garden: new MeshStandardMaterial({ name: "Planted area", color: 0x54805a, roughness: 0.94 }),
  asphalt: new MeshStandardMaterial({ name: "Parking and service floor", color: 0x858990, roughness: 0.9 }),
};
const boxGeometry = new BoxGeometry(1, 1, 1);
boxGeometry.deleteAttribute("uv");
const lineworkMaterials = new Map();
const residentialTemplates = new Map();
const unitTemplates = new Map();

function group(parent, name, extras = {}) {
  const node = new Group();
  node.name = name;
  node.userData = extras;
  parent.add(node);
  return node;
}

function shapePath(outline, target) {
  outline.forEach((pixel, i) => {
    const [x, z] = point(pixel);
    if (i === 0) target.moveTo(x, -z);
    else target.lineTo(x, -z);
  });
  target.closePath();
  return target;
}

function slab(parent, name, outline, y, thickness, material, holes = []) {
  const shape = shapePath(outline, new Shape());
  shape.holes = holes.map((hole) => shapePath(hole, new Path()));
  const geometry = new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.y = y - thickness;
  parent.add(mesh);
}

function planInk(parent, outline, sheet, holes = []) {
  let material = lineworkMaterials.get(sheet);
  if (!material) {
    material = new MeshBasicMaterial({ name: `Drawing sheet ${sheet} linework`, transparent: true, depthWrite: false, toneMapped: false });
    lineworkMaterials.set(sheet, material);
  }
  const shape = shapePath(outline, new Shape());
  shape.holes = holes.map((hole) => shapePath(hole, new Path()));
  const geometry = new ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const positions = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  // The ground-floor sheet places grid 1 and grid T at a different page origin.
  const [offsetX, offsetZ] = sheet === 5 ? [92, 12] : [0, 0];
  for (let i = 0; i < uv.count; i++) {
    const x = positions.getX(i) / scale + 842 - offsetX;
    const z = positions.getZ(i) / scale + 565 - offsetZ;
    uv.setXY(i, (x - 188) / 1200, (z - 140) / 1000);
  }
  const mesh = new Mesh(geometry, material);
  mesh.name = "PDF plan linework";
  mesh.position.y = 0.035;
  parent.add(mesh);
}

class Parts {
  constructor() {
    this.geometry = new Map();
  }

  add(material, geometry) {
    if (!this.geometry.has(material)) this.geometry.set(material, []);
    this.geometry.get(material).push(geometry);
  }

  box(material, [left, back, right, front], bottom, top) {
    const [x0, z0] = point([left, back]);
    const [x1, z1] = point([right, front]);
    this.add(material, boxGeometry.clone().scale(x1 - x0, top - bottom, z1 - z0)
      .translate((x0 + x1) / 2, (bottom + top) / 2, (z0 + z1) / 2));
  }

  strip(material, from, to, bottom, top, width) {
    const [x0, z0] = point(from);
    const [x1, z1] = point(to);
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 0.001) return;
    this.add(material, boxGeometry.clone().scale(length, top - bottom, width)
      .rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, (bottom + top) / 2, (z0 + z1) / 2));
  }

  attach(parent) {
    for (const [material, pieces] of this.geometry) {
      const mesh = new Mesh(mergeGeometries(pieces), material);
      mesh.name = material.name;
      parent.add(mesh);
    }
  }
}

const edges = (outline) => outline.map((from, i) => [from, outline[(i + 1) % outline.length]]);

function distanceFromEdge([x, z], outline) {
  return Math.min(...edges(outline).map(([[x0, z0], [x1, z1]]) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - x0 - t * dx, z - z0 - t * dz);
  }));
}

function inside([x, z], outline) {
  let inPolygon = false;
  for (const [[x0, z0], [x1, z1]] of edges(outline)) {
    if ((z0 > z) !== (z1 > z) && x < (x1 - x0) * (z - z0) / (z1 - z0) + x0) inPolygon = !inPolygon;
  }
  return inPolygon;
}

function facade(parent, outline, height, parapet = false) {
  const parts = new Parts();
  for (const [from, to] of edges(outline)) {
    const [x0, z0] = from;
    const [x1, z1] = to;
    const length = Math.hypot(x1 - x0, z1 - z0) * scale;
    parts.strip(materials.concrete, from, to, 0, parapet ? 0.18 : 0.17, 0.23);
    parts.strip(materials.glass, from, to, 0.17, height - 0.19, 0.055);
    parts.strip(materials.frame, from, to, height - 0.19, height - 0.10, 0.13);
    const bays = Math.max(1, Math.round(length / (parapet ? 2.6 : 2.2)));
    for (let i = 0; i < bays; i++) {
      const x = x0 + (x1 - x0) * i / bays;
      const z = z0 + (z1 - z0) * i / bays;
      parts.box(materials.frame, [x - 0.9, z - 0.9, x + 0.9, z + 0.9], 0.09, height - 0.10);
    }
  }
  parts.attach(group(parent, parapet ? "Terrace guard and cap" : "Glazing and mullions"));
}

function room(parent, outline, envelope, height, sheet, finish, holes = []) {
  slab(parent, "Unit floor and slab edge", outline, 0.021, 0.235, finish, holes);
  const walls = new Parts();
  // Leave the apartment entry on a corridor-facing edge, away from the glazed perimeter.
  const internal = edges(outline).filter(([[x0, z0], [x1, z1]]) => (
    !envelope || distanceFromEdge([(x0 + x1) / 2, (z0 + z1) / 2], envelope) > 11
  ));
  const door = internal.reduce((longest, edge) => {
    const length = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    return !longest || length(edge) > length(longest) ? edge : longest;
  }, null);
  for (const edge of internal) {
    const [a, b] = edge;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (edge === door && length * scale > 1.8) {
      const opening = 0.52 / (scale * length);
      const middle = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      walls.strip(materials.wall, a, middle(0.5 - opening), 0.025, height - 0.24, 0.13);
      walls.strip(materials.wall, middle(0.5 + opening), b, 0.025, height - 0.24, 0.13);
      walls.strip(materials.wall, middle(0.5 - opening), middle(0.5 + opening), 2.18, height - 0.24, 0.13);
    } else walls.strip(materials.wall, a, b, 0.025, height - 0.24, 0.13);
  }
  for (const rect of partitions[sheet] ?? []) {
    const [x0, z0, x1, z1] = rect;
    const center = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (inside(center, outline) && distanceFromEdge(center, outline) > 7 &&
        [[x0, z0], [x1, z1]].every((corner) => inside(corner, outline)) && !holes.some((hole) => inside(center, hole))) {
      walls.box(materials.wall, rect, 0.025, height - 0.36);
    }
  }
  walls.attach(parent);
}

function stair(parent, bounds, rise, quarterTurn = false) {
  const [left, back, right, front] = bounds;
  const half = (left + right) / 2;
  const depth = front - back;
  const landing = back + depth * 0.69;
  const treads = 18;
  const handrail = 0.89;
  const parts = new Parts();
  const flight = (i, start, finish, dir) => {
    const first = start + (finish - start) * i / 9;
    const last = start + (finish - start) * (i + 1) / 9;
    return dir === 0
      ? [left, Math.min(first, last), half, Math.max(first, last)]
      : dir === 1
        ? [half, Math.min(first, last), right, Math.max(first, last)]
        : [Math.min(first, last), landing, Math.max(first, last), front];
  };
  for (let i = 0; i < 9; i++) {
    const y = (i + 1) * rise / treads;
    parts.box(materials.stairs, flight(i, back, landing, 0), y - 0.12, y);
    const yUpper = y + rise / 2;
    const next = quarterTurn ? flight(i, half, right, 2) : flight(i, landing, back, 1);
    parts.box(materials.stairs, next, yUpper - 0.12, yUpper);
  }
  parts.box(materials.stairs, [left, landing, quarterTurn ? half : right, front], rise / 2 - 0.15, rise / 2);
  const y0 = rise / treads;
  parts.box(materials.frame, [left, back, left + 0.5, back + 0.5], y0, y0 + handrail);
  parts.box(materials.frame, [left, landing - 0.5, left + 0.5, landing], rise / 2, rise / 2 + handrail);
  const node = group(parent, "Internal staircase to Level 25", { fromLevel: 24, toLevel: 25, riseM: rise, treads });
  parts.attach(node);
}

function referenceNumber(entry) {
  const numbered = /^Unit (\d{2})$/.exec(entry.label);
  return numbered ? `${entry.tower}-${entry.level}${numbered[1]}` : `${entry.tower}-${entry.level}-${entry.label.replaceAll(" ", "-")}`;
}

function levelHeight(level) {
  const spot = { "-3": 8.8, "-2": 11.7, "-1": 14.6, 0: 17.9, 1: 20.9, 2: 23.9, 3: 26.9, 24: 94.4, 25: 97.7, 26: 101 };
  return (spot[level] ?? (30.4 + (level - 4) * 3.2)) - scene.userData.datumM;
}

function floorsBelowTowers() {
  const basement = group(scene, "Basement parking", { belowGrade: true });
  for (let level = -3; level <= 3; level++) {
    const sheet = level + 5;
    const envelope = level < 0 ? parking : level === 0 ? groundLevel : level === 3 ? level3 : ground;
    const node = group(level < 0 ? basement : scene, level === 0 ? "Ground level" : `Level ${level}`, {
      level, drawingPage: sheet, elevationM: levelHeight(level) + scene.userData.datumM,
    });
    node.position.y = levelHeight(level);
    slab(node, "Podium or parking slab", envelope, 0, 0.28, level < 2 ? materials.asphalt : materials.concrete);
    planInk(node, envelope, sheet);
    if (level < 0) continue;
    if (level !== 3) {
      facade(node, envelope, levelHeight(level + 1) - levelHeight(level));
    } else {
      const amenities = [
        ["Executive lounge and reception", rectangle(344,203,594,450)],
        ["KTV and function rooms", rectangle(383,487,616,927)],
        ["Gym and condo management", rectangle(1066,199,1298,678)],
        ["Library and daycare", rectangle(1180,682,1337,929)],
      ];
      for (const [name, outline] of amenities) {
        slab(node, name, outline, 0.023, 0.08, materials.office);
        facade(group(node, name + " enclosure"), outline, 3.20);
      }
      slab(node, "Level 3 infinity swimming pool", facilities.level3Pool, 0.045, 0.045, materials.water);
      slab(node, "Level 3 children’s pool", facilities.level3KidsPool, 0.045, 0.045, materials.water);
      slab(node, "Outdoor function garden", facilities.level3Garden, 0.04, 0.04, materials.garden);
    }
  }
}

function upperHoles(letter, index) {
  const [x0, z0, x1, z1] = stairs[letter][index];
  return [...upperVoids[letter][index], rectangle(x0 + 1, z0 - 0.5, x1 - 0.25, z1 - 0.2)];
}

function tower(letter) {
  const tower = group(scene, `Tower ${letter}`, { tower: letter, residentialLevels: [4, 25] });
  const homes = register.filter((entry) => entry.tower === letter);
  for (let level = 4; level <= 25; level++) {
    const layout = level > 4 && level < 23 ? 5 : level;
    const sheet = { 4: 9, 5: 10, 23: 11, 24: 12, 25: 13 }[layout];
    const entries = homes.filter((entry) => entry.level === level || entry.upperLevel === level);
    const floor = group(tower, `Level ${level}`, {
      level, drawingPage: sheet, elevationM: levelHeight(level) + scene.userData.datumM,
      ...(level === 25 ? { unitCount: 0, continuationOf: 24 } : { unitCount: entries.length }),
    });
    floor.position.y = levelHeight(level);
    const height = levelHeight(level + 1) - levelHeight(level);
    const outline = typical[letter];
    const key = [letter, layout].join("/");
    const roomOutlines = unitOutlines[layout][letter];
    if (entries.length !== roomOutlines.length) throw Error(`Register and plan differ for Tower ${letter}, Level ${level}`);
    if (level <= 23) {
      if (!residentialTemplates.has(key)) {
        const base = new Group();
        base.name = "Structure and circulation";
        slab(base, "Traced structural floor plate", outline, 0, 0.26, materials.concrete);
        planInk(base, outline, sheet);
        facade(base, outline, height);
        const parts = new Parts();
        for (const core of cores[letter]) {
          for (const [a, b] of edges(core)) parts.strip(materials.concrete, a, b, 0, height - 0.19, 0.2);
        }
        parts.attach(group(base, "Lift cores and common stair enclosures"));
        residentialTemplates.set(key, base);
      }
      floor.add(residentialTemplates.get(key).clone());
    }
    const units = group(floor, level > 23 ? "Duplex residences" : "Residences");
    entries.forEach((entry, index) => {
      const unitNumber = referenceNumber(entry);
      const metadata = level === 25
        ? { tower: letter, level, unitRef: unitNumber, upperAreaM2: entry.upperAreaM2 }
        : { ...entry, unitNumber, ...(entry.upperLevel ? { internalStaircase: true, storeys: 2 } : {}) };
      const unit = group(units, `${unitNumber} ${level === 25 ? "upper level" : entry.architectLayout}`, metadata);
      const boundary = roomOutlines[index];
      const templateKey = `${key}/${index}`;
      if (!unitTemplates.has(templateKey)) {
        const template = new Group();
        const holes = level === 25 ? upperHoles(letter, index) : [];
        room(template, boundary, level <= 23 ? outline : boundary, height, sheet, materials.floors, holes);
        if (level > 23) {
          facade(template, boundary, height);
          planInk(template, boundary, sheet, holes);
        }
        unitTemplates.set(templateKey, template);
      }
      for (const object of unitTemplates.get(templateKey).children) unit.add(object.clone(true));
      if (level === 24) stair(unit, stairs[letter][index], levelHeight(25) - levelHeight(24), letter === "A");
    });
    if (letter === "A" && level === 23) {
      const office = group(floor, "Level 23 Office Area", { use: "Office", level, areaM2: 840 });
      room(office, facilities.office23, outline, height, sheet, materials.office);
    }
    if (letter === "A" && level >= 24) {
      const office = group(floor, "Penthouse Office", { use: "Office", level, areaM2: level === 24 ? 229 : 170 });
      const boundary = level === 24 ? facilities.office24 : facilities.office25;
      const holes = level === 25 ? [rectangle(...stairs.office)] : [];
      room(office, boundary, boundary, height, sheet, materials.office, holes);
      facade(office, boundary, height);
      planInk(office, boundary, sheet, holes);
      if (level === 24) stair(office, stairs.office, levelHeight(25) - levelHeight(24));
    }
    if (level >= 24) {
      const lobby = letter === "A" ? [[452,320],[579,320],[579,337],[630,337],[630,453],[452,453]]
        : [[1054,700],[1063,700],[1063,666],[1227,666],[1227,816],[1142,816],[1142,813],[1054,813]];
      slab(floor, "Upper lift lobby", lobby, 0.01, 0.25, materials.concrete);
      planInk(floor, lobby, sheet);
    }
    if (level === 24) {
      slab(floor, "Setback roof terrace", terraces[letter], 0, 0.27, materials.concrete);
      planInk(floor, terraces[letter], sheet);
      facade(floor, terraces[letter], 1.15, true);
      slab(floor, "Roof garden", facilities.roofGardens[letter === "A" ? 0 : 1], 0.055, 0.055, materials.garden);
      const service = letter === "A" ? rectangle(382,453,617,650) : rectangle(1065,480,1299,650);
      slab(floor, "Mechanical service floor", service, 0.025, 0.27, materials.concrete);
      facade(floor, service, 3.27);
      if (letter === "A") slab(floor, "Luxury Penthouse swimming pool", facilities.penthousePool, 0.053, 0.05, materials.water);
    }
  }
  const roof = group(tower, "Roof Level - Sheet 032-00", { drawingPage: 14, elevationM: 101 });
  roof.position.y = levelHeight(26);
  slab(roof, "Traced roof slab", crowns[letter], 0, 0.32, materials.concrete);
  planInk(roof, crowns[letter], 14);
  facade(roof, crowns[letter], 0.95, true);
}

floorsBelowTowers();
tower("A");
tower("B");

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

// Embed the PDF-derived floor linework as ordinary glTF PNG textures.
async function embedLinework(data) {
  const raw = Buffer.from(data);
  const jsonLength = raw.readUInt32LE(12);
  const doc = JSON.parse(raw.subarray(20, 20 + jsonLength));
  const binary = raw.subarray(28 + jsonLength);
  const chunks = [binary];
  let offset = binary.length;
  doc.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }];
  doc.images = [];
  doc.textures = [];
  for (const material of doc.materials) {
    const matched = /^Drawing sheet (\d+) linework$/.exec(material.name);
    if (!matched) continue;
    const file = await readFile(here(`./data/residence-plan-lines/sheet-${matched[1].padStart(2, "0")}.png`));
    doc.images.push({ mimeType: "image/png", bufferView: doc.bufferViews.length });
    doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: file.length });
    doc.textures.push({ sampler: 0, source: doc.images.length - 1 });
    material.pbrMetallicRoughness.baseColorTexture = { index: doc.textures.length - 1 };
    const padding = (4 - file.length % 4) % 4;
    chunks.push(file, Buffer.alloc(padding));
    offset += file.length + padding;
  }
  doc.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(doc));
  const jsonPadding = Buffer.alloc((4 - json.length % 4) % 4, 0x20);
  const header = Buffer.alloc(20);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + jsonPadding.length + offset, 8);
  header.writeUInt32LE(json.length + jsonPadding.length, 12);
  header.write("JSON", 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(offset);
  binHeader.write("BIN\0", 4);
  return Buffer.concat([header, json, jsonPadding, binHeader, ...chunks]);
}

const output = process.argv[2] ?? fileURLToPath(here("../public/condo/max-residence-towers-plan.glb"));
const glb = await embedLinework(await new GLTFExporter().parseAsync(scene, { binary: true, trs: true }));
await writeFile(output, glb);
console.log(`Exported ${output} (${glb.length.toLocaleString("en-US")} bytes)`);
