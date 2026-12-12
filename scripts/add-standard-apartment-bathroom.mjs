import { readFile, writeFile } from "node:fs/promises";
import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry,
  Mesh, MeshStandardMaterial, Path, Shape, Vector2,
} from "three";
import { appendApartmentGeometry, exportApartmentGlb } from "./apartment-glb-export.mjs";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const source = new URL("../public/condo/unit07_apartment_room_access_clean.glb", import.meta.url);
const output = new URL("../public/condo/unit07_apartment_room_access_bathroom.glb", import.meta.url);
const floor = -0.13647461;
const left = -.439;
const right = -.148;
const back = .019;
const front = .293;
const bath = new Group();
bath.name = "Primary Bathroom";
bath.userData.roomId = "bathroom-1";

const finish = (color, roughness = .66, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const grout = finish(0x8e8678);
const tiles = [0xd5cbb8, 0xdad1c0, 0xcfc4af].map((color) => finish(color, .83));
const wall = finish(0xd6c9b1, .9);
const trim = finish(0xe0d7c2, .84);
const porcelain = finish(0xf2efe9, .3);
const stone = finish(0xd8cdbb, .55);
const oak = finish(0x967254, .8);
const metal = finish(0xc3b8a5, .32, .62);
const towel = finish(0xa8997f, .96);

function place(name, geometry, material, x, height, z) {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, floor + height, z);
  bath.add(mesh);
  return mesh;
}

function box(name, material, x, y, z, w, h, d, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new BoxGeometry(w, h, d);
  return place(name, geometry, material, x, y, z);
}

const centerX = (left + right) / 2;
const centerZ = (back + front) / 2;
box("Grout bed", grout, centerX, .003, centerZ, right - left, .006, front - back);
const dx = (right - left) / 5;
const dz = (front - back) / 5;
const tile = new BoxGeometry(dx - .0013, .004, dz - .0013);
for (let row = 0; row < 5; row++) {
  for (let col = 0; col < 5; col++) {
    place("Limestone floor tile", tile, tiles[(row * 2 + col) % tiles.length],
      left + (col + .5) * dx, .007, back + (row + .5) * dz);
  }
}

const thickness = .010;
const wallHeight = .188;
box("Bathroom west partition", wall, left, wallHeight / 2, centerZ, thickness, wallHeight, front - back);
box("Bathroom back partition", wall, centerX, wallHeight / 2, back, right - left, wallHeight, thickness);
box("Cutaway front partition", wall, centerX, .042, front, right - left, .084, thickness);
for (const [a, b] of [[back, .143], [.244, front]]) {
  box("Bathroom door wall", wall, right, .051, (a + b) / 2, thickness, .102, b - a);
}
for (const z of [.143, .244]) box("Oak door jamb", oak, right, .052, z, .016, .104, .007);
box("Bathroom threshold", stone, right, .010, .1935, .018, .006, .101);
box("Partition cap", trim, centerX, .085, front, right - left, .003, .013);

function roundedRectangle(path, width, depth, radius) {
  const x = width / 2;
  const y = depth / 2;
  path.moveTo(-x + radius, -y);
  path.lineTo(x - radius, -y);
  path.quadraticCurveTo(x, -y, x, -y + radius);
  path.lineTo(x, y - radius);
  path.quadraticCurveTo(x, y, x - radius, y);
  path.lineTo(-x + radius, y);
  path.quadraticCurveTo(-x, y, -x, y - radius);
  path.lineTo(-x, -y + radius);
  path.quadraticCurveTo(-x, -y, -x + radius, -y);
  return path;
}

const tubX = -.329;
const tubZ = .077;
const tub = roundedRectangle(new Shape(), .189, .092, .022);
tub.holes.push(roundedRectangle(new Path(), .167, .069, .024));
const tubShell = new ExtrudeGeometry(tub, {
  depth: .057, curveSegments: 8, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2,
});
tubShell.rotateX(-Math.PI / 2);
place("Bathtub with open basin", tubShell, porcelain, tubX, .013, tubZ);
box("Bathtub basin bottom", porcelain, tubX, .026, tubZ, .170, .013, .071, .004);
const drain = new CylinderGeometry(.005, .005, .001, 16);
place("Bath waste", drain, metal, -.394, .033, tubZ);
place("Tub mixer", new CylinderGeometry(.004, .004, .025, 12), metal, -.406, .084, .040);
box("Tub spout", metal, -.406, .098, .049, .008, .006, .022, .002);

const toiletX = -.390;
const bowlZ = .221;
const toilet = new LatheGeometry([
  [0, 0], [.014, 0], [.016, .014], [.021, .029], [.022, .036],
  [.018, .038], [.016, .034], [.013, .028], [0, .024],
].map(([r, h]) => new Vector2(r, h)), 24);
place("Toilet bowl", toilet, porcelain, toiletX, .009, bowlZ).scale.z = 1.20;
box("Toilet tank", porcelain, toiletX, .044, .183, .043, .066, .022, .005);
place("Dual flush button", new CylinderGeometry(.004, .004, .002, 12), metal, toiletX, .078, .183);

const vanityX = -.263;
const vanityZ = .255;
box("Oak vanity", oak, vanityX, .050, vanityZ, .116, .080, .051, .003);
box("Vanity stone top", stone, vanityX, .092, vanityZ, .119, .008, .054, .002);
const basin = new LatheGeometry([
  [0, 0], [.022, 0], [.026, .008], [.026, .011], [.022, .011], [.019, .006], [0, .004],
].map(([r, h]) => new Vector2(r, h)), 24);
place("Vanity vessel sink", basin, porcelain, vanityX, .096, vanityZ).scale.z = .72;
place("Vanity faucet", new CylinderGeometry(.003, .003, .017, 12), metal, vanityX, .107, .235);
box("Vanity spout", metal, vanityX, .117, .242, .006, .005, .019, .002);
box("Towel rail", metal, -.430, .129, .245, .007, .004, .056, .001);
box("Folded bath towel", towel, -.425, .107, .245, .006, .043, .038, .002);

await writeFile(output, appendApartmentGeometry(await readFile(source), await exportApartmentGlb(bath)));
console.log(`Exported the Primary Bathroom in ${output.pathname.split("/").at(-1)}`);
