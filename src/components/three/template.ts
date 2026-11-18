import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Turns an imported apartment model into a lightweight template that can be
 * repeated in every unit:
 *
 * - Anything outside the model's main body is dropped: light-emitter planes that
 *   renderers (Corona, V-Ray, Cycles) export floating above the scene, and stray
 *   leftovers far from the rest. They would show up as white slabs or specks and
 *   blow up the model's size. Emitters inside the model (bulbs, lamps) are kept.
 * - Every mesh is baked into world space and meshes sharing a material are merged,
 *   so a model with thousands of small objects becomes a few dozen draw calls.
 *
 * The result is centred on the origin and stands on y = 0.
 */
export function buildTemplate(source: THREE.Object3D): { object: THREE.Group; size: THREE.Vector3 } {
  const strays = findStrayMeshes(source);
  const kept: THREE.Mesh[] = [];
  source.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !strays.has(o as THREE.Mesh)) kept.push(o as THREE.Mesh);
  });
  const object = mergeByMaterial(kept);

  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.set(-center.x, -box.min.y, -center.z);
  const wrapper = new THREE.Group();
  wrapper.add(object);
  return { object: wrapper, size };
}

/**
 * Meshes outside the model's main body: floating light-emitter planes and stray
 * leftovers far from everything else. Emitters inside the body (bulbs) are not strays.
 */
export function findStrayMeshes(source: THREE.Object3D): Set<THREE.Mesh> {
  source.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  source.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const core = mainBody(meshes.filter((m) => !isEmitter(m)));
  // Nothing but emitters: keep everything
  if (core.isEmpty()) return new Set();
  const body = core.clone().expandByScalar(core.getSize(new THREE.Vector3()).length() * 0.02);
  return new Set(meshes.filter((m) => !body.intersectsBox(new THREE.Box3().setFromObject(m))));
}

/** Bounding box of the visible meshes (Box3.setFromObject also counts hidden ones). */
export function visibleBounds(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.visible) box.expandByObject(o);
  });
  return box;
}

/**
 * Bounding box of the model's main body. Mesh centres outside the 1st–99th
 * percentile range (plus 25% of that range) on any axis are outliers and ignored.
 */
function mainBody(meshes: THREE.Mesh[]) {
  const boxes = meshes.map((m) => new THREE.Box3().setFromObject(m)).filter((b) => !b.isEmpty());
  const body = new THREE.Box3();
  if (boxes.length < 20) {
    boxes.forEach((b) => body.union(b));
    return body;
  }
  const centers = boxes.map((b) => b.getCenter(new THREE.Vector3()));
  const range = (["x", "y", "z"] as const).map((axis) => {
    const v = centers.map((c) => c[axis]).sort((a, b) => a - b);
    const lo = v[Math.floor(v.length * 0.01)];
    const hi = v[Math.ceil(v.length * 0.99) - 1];
    const pad = (hi - lo) * 0.25;
    return [lo - pad, hi + pad] as const;
  });
  boxes.forEach((b, i) => {
    const c = centers[i];
    if ((["x", "y", "z"] as const).every((axis, k) => c[axis] >= range[k][0] && c[axis] <= range[k][1])) body.union(b);
  });
  return body;
}

/** A pure light source: black base colour with a bright emissive colour. */
function isEmitter(mesh: THREE.Mesh) {
  const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
  if (!mat?.emissive || !mat.color) return false;
  const base = mat.color.r + mat.color.g + mat.color.b;
  const glow = (mat.emissive.r + mat.emissive.g + mat.emissive.b) * (mat.emissiveIntensity ?? 1);
  return base < 0.05 && glow > 0.5 && !mat.map;
}

function mergeByMaterial(meshes: THREE.Mesh[]): THREE.Group {
  const buckets = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();
  const group = new THREE.Group();

  for (const mesh of meshes) {
    // Multi-material, skinned and instanced meshes are kept as separate objects
    if (Array.isArray(mesh.material) || (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) {
      const copy = new THREE.Mesh(mesh.geometry, mesh.material);
      copy.applyMatrix4(mesh.matrixWorld);
      group.add(copy);
      continue;
    }
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    // Only geometries with the same attribute layout can be merged
    const key = [mesh.material.uuid, Object.keys(geometry.attributes).sort().join(","), geometry.index ? "i" : "n", Object.keys(geometry.morphAttributes).length].join("|");
    const bucket = buckets.get(key) ?? { material: mesh.material, geometries: [] };
    bucket.geometries.push(geometry);
    buckets.set(key, bucket);
  }

  buckets.forEach(({ material, geometries }) => {
    const merged = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries, false);
    if (merged) group.add(new THREE.Mesh(merged, material));
    else geometries.forEach((g) => group.add(new THREE.Mesh(g, material)));
  });
  return group;
}

const GROUND_RE = /ground|podium|parking|basement|lobby|plinth|stilt/i;
const ROOF_RE = /roof|parapet|terrace|attic/i;

/**
 * Guesses which vertical slice of a whole-building model holds the residential
 * floors, as fractions of its visible height: above anything named like a ground
 * floor / podium and below anything named like a roof. Falls back to the full height.
 */
export function detectFloorBand(root: THREE.Object3D): { bottom: number; top: number } {
  const box = visibleBounds(root);
  const height = box.max.y - box.min.y;
  if (!(height > 0)) return { bottom: 0, top: 1 };

  let groundTop = -Infinity;
  let roofBottom = Infinity;
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || !o.visible) return;
    let names = "";
    for (let n: THREE.Object3D | null = o; n && n !== root; n = n.parent) names += ` ${n.name}`;
    const b = new THREE.Box3().setFromObject(o);
    if (GROUND_RE.test(names)) groundTop = Math.max(groundTop, b.max.y);
    // A podium can have a roof too; only upper roofs bound the tower floors.
    if (ROOF_RE.test(names) && b.min.y >= box.min.y + height * 0.5) roofBottom = Math.min(roofBottom, b.min.y);
  });

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const bottom = Number.isFinite(groundTop) ? clamp((groundTop - box.min.y) / height, 0, 0.6) : 0;
  const top = Number.isFinite(roofBottom) ? clamp((roofBottom - box.min.y) / height, 0.4, 1) : 1;
  return top > bottom + 0.05 ? { bottom: +bottom.toFixed(3), top: +top.toFixed(3) } : { bottom: 0, top: 1 };
}
