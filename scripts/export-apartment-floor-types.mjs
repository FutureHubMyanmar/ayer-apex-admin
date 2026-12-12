import { writeFile } from "node:fs/promises";
import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Scene, SphereGeometry, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { exportApartmentGlb } from "./apartment-glb-export.mjs";

const material = (color, roughness = .75, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const cream = material(0xeee2ce);
const plaster = material(0xe6ddc9);
const edge = material(0xc0ae96);
const limestone = material(0xd5cbb8);
const grout = material(0x958b7c);
const oak = material(0xb88757);
const walnut = material(0x674530);
const ivory = material(0xf3ece0);
const linen = material(0xd9c7ac);
const burgundy = material(0x8d3940);
const olive = material(0x566c51);
const dark = material(0x302c2a);
const brass = material(0xb49a72, .38, .48);
const chrome = material(0xb7b5ae, .29, .66);
const ceramic = material(0xf4f2e9, .27);
const glass = new MeshStandardMaterial({ color: 0xbdd8da, roughness: .24, transparent: true, opacity: .24, depthWrite: false });
const planks = [0xcda579, 0xd6b38a, 0xcb9f74, 0xdbbd97].map((color) => material(color));
const boxes = new Map();

function mesh(root, label, geometry, finish, x, y, z) {
  const object = new Mesh(geometry, finish);
  object.name = label;
  object.position.set(x, y, z);
  root.add(object);
  return object;
}

function box(root, label, finish, x, y, z, w, h, d, radius = 0) {
  const key = [w, h, d, radius].join(",");
  if (!boxes.has(key)) boxes.set(key, radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new BoxGeometry(w, h, d));
  return mesh(root, label, boxes.get(key), finish, x, y, z);
}

function cylinder(root, label, finish, x, y, z, top, bottom, height, segments = 20) {
  return mesh(root, label, new CylinderGeometry(top, bottom, height, segments), finish, x, y, z);
}

function area(root, id, label, x, z, level, w, d, floor = "wood") {
  const group = new Group();
  group.name = label;
  group.userData.roomId = id;
  group.position.set(x, level, z);
  root.add(group);
  if (floor === "wood") {
    const count = Math.ceil(w / .32);
    for (let i = 0; i < count; i++) {
      box(group, "Oak floorboard", planks[i % planks.length], w * (i + .5) / count, .024, d / 2, w / count - .012, .024, d);
    }
  } else {
    box(group, "Stone floor bed", grout, w / 2, .018, d / 2, w, .025, d);
    const cols = Math.ceil(w / .82);
    const rows = Math.ceil(d / .82);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      box(group, "Limestone floor tile", limestone, w * (i + .5) / cols, .033, d * (j + .5) / rows, w / cols - .018, .017, d / rows - .018);
    }
  }
  return group;
}

function partitionX(root, label, x0, x1, z, y, height) {
  box(root, label, plaster, (x0 + x1) / 2, y + height / 2, z, x1 - x0, height, .15);
}

function partitionZ(root, label, x, z0, z1, y, height) {
  box(root, label, plaster, x, y + height / 2, (z0 + z1) / 2, .15, height, z1 - z0);
}

function shell(root, w, d, y = 0, x = 0, z = 0, rearGlazing = true) {
  partitionZ(root, "West cutaway exterior", x, z, z + d, y, 1.45);
  partitionZ(root, "East cutaway edge", x + w, z, z + d, y, .43);
  partitionX(root, "Front cutaway sill", x, x + w, z + d, y, .38);
  if (!rearGlazing) return;
  partitionX(root, "Rear window sill", x, x + w, z, y, .71);
  const width = w / Math.ceil(w / 2.8);
  for (let start = 0; start < w - .1; start += width) {
    box(root, "Rear window glass", glass, x + start + width / 2, y + 1.37, z, width - .12, 1.31, .047);
    box(root, "Bronze window jamb", brass, x + start, y + 1.38, z, .075, 1.36, .11);
    box(root, "Window head rail", brass, x + start + width / 2, y + 2.04, z, width, .07, .11);
  }
  box(root, "Window end jamb", brass, x + w, y + 1.38, z, .075, 1.36, .11);
}

function plant(root, x, y, z) {
  cylinder(root, "Planter", edge, x, y + .22, z, .24, .19, .44);
  cylinder(root, "Plant stem", walnut, x, y + .56, z, .02, .03, .42, 10);
  for (const [sx, sy, sz] of [[-.14,.82,.06],[.14,.88,.04],[0,.98,-.06]]) {
    mesh(root, "Plant foliage", new SphereGeometry(.21, 10, 8), olive, x + sx, y + sy, z + sz).scale.y = 1.22;
  }
}

function bedroom(root, id, name, x, z, y, w, d, primary = false) {
  const room = area(root, id, name, x, z, y, w, d);
  const bedWidth = primary ? 1.88 : 1.55;
  const middle = w / 2;
  box(room, "Bedroom rug", linen, middle, .047, 1.85, bedWidth + .75, .021, 2.63, .009);
  box(room, "Walnut bed frame", walnut, middle, .25, 1.5, bedWidth + .14, .40, 2.18, .05);
  box(room, "Upholstered headboard", oak, middle, .64, .44, bedWidth + .21, 1.24, .13, .04);
  box(room, "Mattress", ivory, middle, .53, 1.52, bedWidth, .22, 2.08, .06);
  box(room, "Duvet", primary ? burgundy : olive, middle, .67, 1.92, bedWidth - .08, .10, 1.18, .045);
  for (const side of [-1, 1]) {
    box(room, "Pillow", ivory, middle + side * bedWidth * .23, .69, .74, bedWidth * .39, .16, .43, .07);
    const bx = middle + side * (bedWidth / 2 + .40);
    box(room, "Walnut nightstand", walnut, bx, .29, .63, .48, .53, .46, .02);
    cylinder(room, "Bedside lamp base", brass, bx, .69, .65, .036, .053, .26, 12);
    cylinder(room, "Bedside linen shade", ivory, bx, .89, .65, .105, .143, .19, 12);
  }
  box(room, "Built-in wardrobe", oak, w - .32, .99, d - .84, .59, 1.90, 1.27, .015);
}

function bathroom(root, id, name, x, z, y, w, d, bathtub = false) {
  const room = area(root, id, name, x, z, y, w, d, "stone");
  if (bathtub) {
    const tw = Math.min(w - .42, 1.76);
    box(room, "Tub base", ceramic, w / 2, .23, .61, tw, .38, .80, .10);
    for (const zz of [.24, .98]) box(room, "Bathtub rim", ceramic, w / 2, .48, zz, tw, .13, .12, .055);
    for (const xx of [w / 2 - tw / 2 + .055, w / 2 + tw / 2 - .055]) {
      box(room, "Bathtub end", ceramic, xx, .48, .61, .13, .13, .79, .055);
    }
    cylinder(room, "Tub faucet", chrome, w / 2 + .52, .62, .29, .025, .025, .20, 12);
  } else {
    box(room, "Walk-in shower tray", ceramic, .62, .08, .66, 1.03, .12, 1.16, .045);
    box(room, "Shower glass", glass, 1.16, .81, .63, .028, 1.53, 1.14);
    box(room, "Shower bronze jamb", brass, 1.16, .81, .10, .051, 1.53, .044);
  }
  const toiletZ = Math.max(1.49, d - .90);
  cylinder(room, "Toilet pedestal", ceramic, .42, .24, toiletZ, .14, .115, .38);
  const seat = mesh(room, "Toilet bowl", new SphereGeometry(1, 16, 12), ceramic, .42, .37, toiletZ + .09);
  seat.scale.set(.215, .16, .28);
  box(room, "Toilet cistern", ceramic, .42, .51, toiletZ - .24, .39, .48, .19, .055);
  const vanityX = w - .72;
  const vanityZ = d - .43;
  box(room, "Walnut vanity", walnut, vanityX, .43, vanityZ, 1.01, .73, .55, .02);
  box(room, "Vanity stone top", limestone, vanityX, .82, vanityZ, 1.08, .09, .61, .02);
  const basin = cylinder(room, "Porcelain basin", ceramic, vanityX, .91, vanityZ, .25, .18, .15);
  basin.scale.z = .70;
  cylinder(room, "Vanity mixer", chrome, vanityX, .99, vanityZ + .20, .025, .025, .25, 12);
}

function living(root, name, x, z, y, w, d, id = "living") {
  const room = area(root, id, name, x, z, y, w, d);
  const sofaX = w * .43;
  const sofaZ = d * .51;
  const sofaW = Math.min(w - 1.1, 3.15);
  box(room, "Woven rug", linen, sofaX, .044, sofaZ + .66, sofaW + .53, .026, Math.min(d - .55, 2.8), .012);
  box(room, "Sofa base", walnut, sofaX, .18, sofaZ, sofaW, .25, .90, .06);
  box(room, "Curved sofa", ivory, sofaX, .40, sofaZ, sofaW, .32, .94, .10);
  box(room, "Sofa back", ivory, sofaX, .67, sofaZ - .35, sofaW, .54, .25, .09);
  for (const [i, fill] of [burgundy, linen, olive].entries()) {
    box(room, "Sofa cushion", fill, sofaX + (i - 1) * .61, .67, sofaZ - .13, .40, .37, .18, .064);
  }
  const table = cylinder(room, "Stone coffee table", limestone, sofaX, .42, sofaZ + 1.19, .62, .62, .13);
  table.scale.x = 1.38;
  cylinder(room, "Coffee-table plinth", walnut, sofaX, .19, sofaZ + 1.19, .23, .29, .33);
  plant(room, w - .49, .036, .49);
}

function dining(root, id, x, z, y, w, d) {
  const room = area(root, id, "Dining", x, z, y, w, d);
  box(room, "Dining table", walnut, w / 2, .80, d / 2, 2.2, .13, 1.01, .056);
  for (const offset of [-.77, .77]) box(room, "Dining table legs", walnut, w / 2 + offset, .39, d / 2, .18, .70, .72, .025);
  for (const side of [-1, 1]) for (const offset of [-.75, 0, .75]) {
    const x = w / 2 + offset;
    const z = d / 2 + side * .78;
    box(room, "Chair frame", oak, x, .22, z, .42, .38, .40, .025);
    box(room, "Upholstered seat", linen, x, .45, z, .48, .17, .47, .044);
    box(room, "Chair back", linen, x, .70, z + side * .17, .48, .50, .11, .044);
  }
  cylinder(room, "Table centerpiece", ceramic, w / 2, .98, d / 2, .115, .08, .25, 12);
}

function kitchen(root, x, z, y, w, d) {
  const room = area(root, "kitchen", "Kitchen", x, z, y, w, d, "stone");
  for (let xx = .48; xx < w - .32; xx += .63) {
    box(room, "Oak cabinet", oak, xx, .47, .44, .59, .85, .66, .015);
    box(room, "Cabinet pull", brass, xx, .70, .78, .16, .038, .038, .009);
  }
  box(room, "Kitchen limestone worktop", limestone, w / 2, .92, .44, w - .26, .105, .74, .026);
  box(room, "Inset kitchen sink", chrome, w * .69, .985, .44, .52, .043, .39, .018);
  cylinder(room, "Kitchen tap", chrome, w * .69, 1.12, .23, .026, .026, .26, 12);
  box(room, "Induction cooktop", dark, w * .34, .984, .44, .60, .021, .51, .02);
  for (const ox of [-.145, .145]) for (const oz of [-.143, .143]) {
    cylinder(room, "Induction burner", brass, w * .34 + ox, .997, .44 + oz, .075, .075, .004, 18);
  }
  box(room, "Kitchen island wood base", walnut, w / 2, .48, d * .57, 2.20, .85, .86, .025);
  box(room, "Waterfall island top", limestone, w / 2, .95, d * .57, 2.31, .13, 1.00, .025);
}

function floor23() {
  const root = new Scene();
  root.name = "Floor 23 – Junior Penthouse sample";
  root.userData = { floorType: 23, layoutType: "single-level junior penthouse", illustrative: true };
  const w = 16.5;
  const d = 13.2;
  box(root, "Single-level slab", edge, w / 2, -.13, d / 2, w + .16, .26, d + .16);
  box(root, "Entry and circulation floor", limestone, w / 2, .009, d / 2, w, .018, d);
  shell(root, w, d);

  bedroom(root, "bedroom-1", "Primary bedroom", .25, .22, 0, 5.42, 5.04, true);
  bathroom(root, "bathroom-1", "Primary bath", 5.82, .22, 0, 2.17, 3.45, true);
  bedroom(root, "bedroom-2", "Bedroom 2", 8.16, .22, 0, 3.83, 5.04);
  bedroom(root, "bedroom-3", "Bedroom 3", 12.18, .22, 0, 4.08, 5.04);
  bathroom(root, "bathroom-2", "Common bath", 13.49, 5.44, 0, 2.77, 2.53);
  living(root, "Living room", .25, 6.00, 0, 5.75, 6.88);
  dining(root, "dining", 6.10, 7.08, 0, 4.34, 5.80);
  kitchen(root, 10.60, 8.15, 0, 5.66, 4.73);

  partitionZ(root, "Primary suite wall", 5.75, .12, 2.03, 0, 1.42);
  partitionZ(root, "Primary ensuite return", 5.75, 3.13, 5.32, 0, 1.42);
  partitionZ(root, "Bedroom partition", 8.08, .12, 5.32, 0, 1.43);
  partitionZ(root, "Bedroom partition", 12.08, .12, 5.32, 0, 1.43);
  for (const [from, to] of [[.10, 3.91], [4.99, 8.08], [8.08, 10.50], [11.55, 12.08], [12.08, 14.74], [15.79, 16.42]]) {
    partitionX(root, "Bedroom entry wall", from, to, 5.32, 0, 1.25);
  }
  partitionX(root, "Ensuite cutaway partition", 5.75, 8.08, 3.75, 0, .90);
  partitionX(root, "Common bath wall", 13.38, 16.43, 8.05, 0, .95);
  partitionZ(root, "Bathroom entry return", 13.38, 6.46, 8.05, 0, 1.18);
  return root;
}

function rail(root, from, to, radius) {
  const delta = to.clone().sub(from);
  const center = from.clone().add(to).multiplyScalar(.5);
  const handrail = cylinder(root, "Bronze stair rail", brass, center.x, center.y, center.z, radius, radius, delta.length(), 12);
  handrail.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize());
}

function interiorStair(root, rise) {
  const stairs = new Group();
  stairs.name = "Internal staircase – lower to upper level";
  stairs.userData = { type: "stairs", connectsLevels: [0, 1] };
  root.add(stairs);
  const count = 17;
  const tread = .308;
  const x = 9.77;
  const lowZ = 11.98;
  const width = 2.10;
  for (let step = 0; step < count; step++) {
    const top = (step + 1) * rise / count;
    const z = lowZ - (step + .5) * tread;
    box(stairs, `Stair riser ${step + 1}`, cream, x, top / 2, z, width, top, tread);
    box(stairs, `Oak stair tread ${step + 1}`, oak, x, top + .016, z, width + .02, .032, tread + .007);
    if (step % 3 === 0) {
      for (const side of [-1, 1]) {
        cylinder(stairs, "Stair baluster", brass, x + side * 1.00, top + .49, z, .019, .019, .97, 10);
      }
    }
  }
  for (const side of [-1, 1]) {
    const railX = x + side * 1.00;
    rail(stairs, new Vector3(railX, .98 + rise / count, lowZ - tread * .5),
      new Vector3(railX, rise + .98, lowZ - tread * (count - .5)), .036);
  }
}

function floor24() {
  const root = new Scene();
  root.name = "Floor 24 – Duplex Penthouse sample";
  root.userData = { floorType: 24, layoutType: "duplex penthouse", illustrative: true };
  const w = 17;
  const d = 13.5;
  const upperY = 3.22;
  box(root, "Lower level slab", edge, w / 2, -.14, d / 2, w + .16, .28, d + .16);
  box(root, "Lower circulation floor", limestone, w / 2, .008, d / 2, w, .016, d);
  shell(root, w, d);

  bedroom(root, "bedroom-4", "Guest bedroom – lower", .35, .24, 0, 5.28, 4.96);
  bathroom(root, "bathroom-3", "Guest bath – lower", 5.81, .24, 0, 2.35, 3.33);
  kitchen(root, 11.07, .26, 0, 5.59, 6.08);
  living(root, "Double-height living room", .35, 5.92, 0, 8.02, 7.25);
  dining(root, "dining", 11.16, 7.31, 0, 5.50, 5.86);
  partitionZ(root, "Lower bedroom wall", 5.72, .14, 5.26, 0, 1.28);
  partitionX(root, "Lower bedroom wall", .19, 3.91, 5.28, 0, 1.22);
  partitionX(root, "Lower bedroom return", 5.01, 5.72, 5.28, 0, 1.22);
  partitionZ(root, "Guest bath wall", 8.25, .14, 3.64, 0, 1.25);
  partitionX(root, "Guest bath return", 5.72, 6.22, 3.64, 0, .95);
  partitionX(root, "Guest bath return", 7.35, 8.25, 3.64, 0, .95);
  interiorStair(root, upperY);

  const upper = new Group();
  upper.name = "Upper Level";
  upper.position.y = upperY;
  root.add(upper);
  // Leave the stairwell open to the front edge of the upper deck.
  for (const [name, x0, x1, z0, z1] of [
    ["Upper west slab", .43, 8.53, .23, 11.80],
    ["Upper east slab", 11.01, 16.58, .23, 11.80],
    ["Upper stair landing", 8.53, 11.01, .23, 6.74],
  ]) {
    box(upper, name, edge, (x0 + x1) / 2, -.11, (z0 + z1) / 2, x1 - x0, .22, z1 - z0);
    box(upper, "Upper circulation floor", limestone, (x0 + x1) / 2, .01, (z0 + z1) / 2, x1 - x0, .02, z1 - z0);
  }
  partitionZ(upper, "Upper west cutaway", .43, .23, 11.80, 0, 1.30);
  partitionZ(upper, "Upper east cutaway", 16.58, .23, 11.80, 0, .40);
  partitionX(upper, "Upper west deck edge", .43, 8.53, 11.80, 0, .38);
  partitionX(upper, "Upper east deck edge", 11.01, 16.58, 11.80, 0, .38);
  partitionX(upper, "Rear penthouse window bench", .43, 16.58, .23, 0, .60);
  for (const x of [8.53, 11.01]) {
    box(upper, "Stairwell safety glass", glass, x, .48, 9.27, .038, .88, 5.06);
    box(upper, "Stairwell bronze top rail", brass, x, .95, 9.27, .057, .061, 5.06);
  }
  bedroom(upper, "bedroom-1", "Primary bedroom – upper", .60, .39, 0, 5.72, 5.38, true);
  bedroom(upper, "bedroom-2", "Bedroom 2 – upper", 6.52, .39, 0, 5.06, 4.28);
  bedroom(upper, "bedroom-3", "Bedroom 3 – upper", 11.79, .39, 0, 4.58, 5.33);
  bathroom(upper, "bathroom-1", "Primary ensuite – upper", .60, 5.93, 0, 3.78, 2.93, true);
  bathroom(upper, "bathroom-2", "Upper bathroom", 13.67, 7.52, 0, 2.66, 3.40);
  living(upper, "Upper lounge", 4.77, 7.23, 0, 3.56, 4.33, "upper-lounge");
  partitionZ(upper, "Upper bedroom wall", 6.42, .29, 5.86, 0, 1.34);
  partitionZ(upper, "Upper bedroom wall", 11.68, .29, 5.78, 0, 1.34);
  partitionX(upper, "Primary suite return", .47, 1.66, 5.85, 0, 1.26);
  partitionX(upper, "Primary suite return", 2.78, 5.05, 5.85, 0, 1.26);
  partitionZ(upper, "Primary ensuite wall", 4.48, 5.85, 8.96, 0, 1.18);
  partitionX(upper, "Primary ensuite wall", .47, 4.48, 8.96, 0, .88);
  for (const [from, to, z] of [[6.42, 8.91, 4.75], [10.12, 11.68, 4.75], [11.68, 13.59, 5.8], [14.71, 16.49, 5.8]]) {
    partitionX(upper, "Upper bedroom entry wall", from, to, z, 0, 1.23);
  }
  partitionZ(upper, "Upper bath return", 13.58, 8.5, 11.01, 0, 1.17);
  partitionX(upper, "Upper bath wall", 13.58, 16.49, 7.44, 0, 1.17);
  partitionX(upper, "Upper bath cutaway", 13.58, 16.49, 11.01, 0, .73);
  return root;
}

for (const [filename, scene] of [["sky-haven-apartment-23.glb", floor23()], ["sky-haven-apartment-24.glb", floor24()]]) {
  const output = new URL(`../public/condo/${filename}`, import.meta.url);
  const model = await exportApartmentGlb(scene);
  await writeFile(output, model);
  console.log(`Exported ${filename} (${model.byteLength.toLocaleString("en-US")} bytes)`);
}
