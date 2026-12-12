import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { Color, Triangle, Vector3 } from "three";

const original = new URL("../public/condo/unit07_apartment_room_access.glb", import.meta.url);
const output = new URL("../public/condo/unit07_apartment_room_access_clean.glb", import.meta.url);
const file = await readFile(original);
assert.equal(file.toString("ascii", 0, 4), "glTF");
const jsonLength = file.readUInt32LE(12);
const model = JSON.parse(file.subarray(20, 20 + jsonLength));
const binary = file.subarray(28 + jsonLength);
const mesh = model.meshes[0];
assert.equal(mesh.primitives.length, 1);
const source = mesh.primitives[0];

function getAccessor(index, components, componentType) {
  const accessor = model.accessors[index];
  const view = model.bufferViews[accessor.bufferView];
  assert.equal(accessor.componentType, componentType);
  assert.equal(view.buffer, 0);
  const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const bytesPerComponent = componentType === 5123 ? 2 : 4;
  return { ...accessor, offset, stride: view.byteStride ?? components * bytesPerComponent };
}

const positions = getAccessor(source.attributes.POSITION, 3, 5126);
const uv = getAccessor(source.attributes.TEXCOORD_0, 2, 5126);
const index = getAccessor(source.indices, 1, 5123);
const positionAt = (i) => new Vector3(...[0, 4, 8].map((axis) => binary.readFloatLE(positions.offset + i * positions.stride + axis)));
const texcoordAt = (i) => [0, 4].map((axis) => binary.readFloatLE(uv.offset + i * uv.stride + axis));
const floorY = -0.13647461;
const triangle = new Triangle();
const normal = new Vector3();
const detailed = [];
const lounge = [];
const backing = [];

for (let i = 0; i < index.count; i += 3) {
  const face = [0, 1, 2].map((j) => binary.readUInt16LE(index.offset + (i + j) * index.stride));
  triangle.set(...face.map(positionAt));
  triangle.getNormal(normal);
  const atFloor = normal.y > 0.999 && [triangle.a, triangle.b, triangle.c].every((point) => (
    Math.abs(point.y - floorY) < 0.0001
  ));
  if (atFloor && triangle.getArea() > 0.35) {
    // Two broad backing triangles overlap the smaller finished floor faces.
    backing.push(...face);
  } else if (atFloor && face.map(texcoordAt).every(([u, v]) => u > 0.59 && u < 0.85 && v > 0.14 && v < 0.33)) {
    // This UV island also contains a mottled baked finish independent of the overlap.
    lounge.push(...face);
  } else {
    detailed.push(...face);
  }
}
assert.equal(backing.length, 6);
assert(lounge.length >= 9);

const chunks = [binary];
let byteOffset = binary.length;
function append(values, type, componentType, components, target, bounds) {
  const array = componentType === 5123 ? Uint16Array.from(values) : Float32Array.from(values);
  const bytes = Buffer.from(array.buffer);
  const padding = Buffer.alloc((4 - bytes.length % 4) % 4);
  const view = model.bufferViews.length;
  model.bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length, target });
  const accessor = model.accessors.length;
  model.accessors.push({ bufferView: view, count: values.length / components, type, componentType, ...bounds });
  chunks.push(bytes, padding);
  byteOffset += bytes.length + padding.length;
  return accessor;
}
const appendIndices = (values) => append(values, "SCALAR", 5123, 1, 34963);
const backingVertices = new Map();
for (const i of backing) {
  if (!backingVertices.has(i)) backingVertices.set(i, backingVertices.size);
}
const lowered = [...backingVertices.keys()].map((i) => {
  const vertex = positionAt(i);
  vertex.y = Math.fround(vertex.y - 0.001);
  return vertex.toArray();
});
const min = [0, 1, 2].map((axis) => Math.min(...lowered.map((point) => point[axis])));
const max = [0, 1, 2].map((axis) => Math.max(...lowered.map((point) => point[axis])));
const capPositions = append(lowered.flat(), "VEC3", 5126, 3, 34962, { min, max });
const capNormals = append(lowered.flatMap(() => [0, 1, 0]), "VEC3", 5126, 3, 34962);
const floorFinish = model.materials.length;
model.materials.push({
  name: "Matte limestone floor",
  pbrMetallicRoughness: {
    baseColorFactor: [...new Color(0xbdb39f).toArray(), 1],
    metallicFactor: 0,
    roughnessFactor: 0.9,
  },
});
mesh.primitives = [
  { ...source, indices: appendIndices(detailed) },
  { ...source, indices: appendIndices(lounge), material: floorFinish },
  { attributes: { POSITION: capPositions, NORMAL: capNormals }, indices: appendIndices(backing.map((i) => backingVertices.get(i))), material: floorFinish },
];
model.buffers[0].byteLength = byteOffset;
const json = Buffer.from(JSON.stringify(model));
const padding = Buffer.alloc((4 - json.length % 4) % 4, 0x20);
const header = Buffer.alloc(20);
header.write("glTF");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + padding.length + byteOffset, 8);
header.writeUInt32LE(json.length + padding.length, 12);
header.write("JSON", 16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(byteOffset);
binHeader.write("BIN\0", 4);
await writeFile(output, Buffer.concat([header, json, padding, binHeader, ...chunks]));
console.log(`Repaired ${backing.length / 3} overlapping faces and ${lounge.length / 3} affected finish faces`);
