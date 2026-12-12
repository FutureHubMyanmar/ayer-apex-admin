import { readFile, writeFile } from "node:fs/promises";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { appendApartmentGeometry, exportApartmentGlb } from "./apartment-glb-export.mjs";

const source = process.argv[2];
if (!source) throw new Error("Pass the original unit11_apartment.glb file path.");
const output = new URL("../public/condo/sky-haven-apartment-04-22.glb", import.meta.url);
const floors = new Group();
floors.name = "Repaired floor backing – Unit 11";
floors.userData = { floorType: "04-22", reference: "Unit 11", illustrative: true };

// Fit two deck pieces below the adjacent floor faces where the scan has gaps.
const stone = new MeshStandardMaterial({ color: 0xc2b29c, roughness: .88 });
for (const [name, left, right, back, front, top] of [
  ["Rear room floor backing", -.483, .486, -.463, -.178, -.190],
  ["Central and front floor backing", -.374, .487, -.178, .464, -.216],
]) {
  const thickness = .018;
  const deck = new Mesh(new BoxGeometry(right - left, thickness, front - back), stone);
  deck.name = name;
  deck.position.set((left + right) / 2, top - thickness / 2, (back + front) / 2);
  floors.add(deck);
}
await writeFile(output, appendApartmentGeometry(await readFile(source), await exportApartmentGlb(floors)));
console.log("Exported sky-haven-apartment-04-22.glb with the Unit 11 scan and repaired floors.");
