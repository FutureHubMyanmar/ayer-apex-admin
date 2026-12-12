import assert from "node:assert/strict";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};

export async function exportApartmentGlb(object) {
  return Buffer.from(await new GLTFExporter().parseAsync(object, { binary: true, trs: true }));
}

function unpack(glb) {
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
  const jsonEnd = 20 + glb.readUInt32LE(12);
  return {
    document: JSON.parse(glb.toString("utf8", 20, jsonEnd)),
    bytes: glb.subarray(jsonEnd + 8),
  };
}

/** Attach untextured geometry measured in the scanned mesh's local coordinates. */
export function appendApartmentGeometry(baseGlb, additionGlb) {
  const original = unpack(baseGlb);
  const attachment = unpack(additionGlb);
  const model = original.document;
  const added = attachment.document;
  const scene = model.scenes[model.scene ?? 0];
  const baseNode = model.nodes[scene.nodes[0]];
  assert.ok(baseNode.matrix, "The original apartment transform must be retained");
  assert.equal(original.bytes.length % 4, 0);
  assert.equal(model.buffers.length, 1);
  assert.equal(added.buffers.length, 1);
  assert.ok(!added.textures?.length, "Additions must use embedded, texture-free materials");
  const nodeStart = model.nodes.length;
  const meshStart = model.meshes.length;
  const materialStart = model.materials.length;
  const accessorStart = model.accessors.length;
  const viewStart = model.bufferViews.length;

  model.materials.push(...added.materials);
  model.bufferViews.push(...added.bufferViews.map((view) => ({
    ...view, buffer: 0, byteOffset: original.bytes.length + (view.byteOffset ?? 0),
  })));
  model.accessors.push(...added.accessors.map((accessor) => ({ ...accessor, bufferView: viewStart + accessor.bufferView })));
  model.meshes.push(...added.meshes.map((mesh) => ({
    ...mesh,
    primitives: mesh.primitives.map((primitive) => ({
      ...primitive,
      attributes: Object.fromEntries(Object.entries(primitive.attributes).map(([key, index]) => [key, accessorStart + index])),
      ...(primitive.indices == null ? {} : { indices: accessorStart + primitive.indices }),
      material: materialStart + primitive.material,
    })),
  })));
  model.nodes.push(...added.nodes.map((node) => ({
    ...node,
    ...(node.mesh == null ? {} : { mesh: meshStart + node.mesh }),
    ...(node.children == null ? {} : { children: node.children.map((index) => nodeStart + index) }),
  })));
  const root = added.scenes[added.scene ?? 0].nodes[0] + nodeStart;
  model.nodes[root].matrix = baseNode.matrix.slice();
  scene.nodes.push(root);

  const bytes = Buffer.concat([original.bytes, attachment.bytes]);
  model.buffers[0].byteLength = bytes.length;
  const json = Buffer.from(JSON.stringify(model));
  const padding = Buffer.alloc((4 - json.length % 4) % 4, 0x20);
  const header = Buffer.alloc(20);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + padding.length + bytes.length, 8);
  header.writeUInt32LE(json.length + padding.length, 12);
  header.write("JSON", 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(bytes.length);
  binHeader.write("BIN", 4);
  return Buffer.concat([header, json, padding, binHeader, bytes]);
}
