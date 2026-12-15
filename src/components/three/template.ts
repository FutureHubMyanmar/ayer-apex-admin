import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function createTranslucentMaterials(opacity: number, flatStatusTint?: number) {
  const copies = new Map<THREE.Material, Map<string | undefined, THREE.Material>>();

  function translucent(original: THREE.Material, statusTint?: string) {
    const variants = copies.get(original) ?? new Map<string | undefined, THREE.Material>();
    const cached = variants.get(statusTint);
    if (cached) return cached;

    const materialColor = "color" in original && original.color instanceof THREE.Color ? original.color : new THREE.Color(0xc7bbaa);
    const material = flatStatusTint !== undefined && statusTint
      ? new THREE.MeshBasicMaterial({
        color: materialColor.clone().lerp(new THREE.Color(statusTint), flatStatusTint),
        side: original.side,
        toneMapped: false,
      })
      : original.clone();
    material.transparent = true;
    material.opacity = Math.min(original.opacity, opacity);
    material.depthWrite = false;
    if (flatStatusTint === undefined && statusTint && (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial)) {
      const tint = new THREE.Color(statusTint);
      material.color.lerp(tint, 0.8);
      if (material instanceof THREE.MeshStandardMaterial) material.emissive.lerp(tint, 0.18);
    }
    variants.set(statusTint, material);
    copies.set(original, variants);
    return material;
  }

  return {
    forMesh: (material: THREE.Material | THREE.Material[], statusTint?: string) => Array.isArray(material)
      ? material.map((part) => translucent(part, statusTint)) : translucent(material, statusTint),
    dispose: () => copies.forEach((variants) => variants.forEach((material) => material.dispose())),
  };
}

/** Keep the upright curtain wall and let the building's slabs form its ceiling and floor. */
export function curtainWallSides(source: THREE.BufferGeometry) {
  const positions = source.getAttribute("position");
  if (!positions) return null;
  const index = source.index;
  const count = index?.count ?? positions.count;
  const kept: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i + 2 < count; i += 3) {
    const ai = index?.getX(i) ?? i;
    const bi = index?.getX(i + 1) ?? i + 1;
    const ci = index?.getX(i + 2) ?? i + 2;
    a.fromBufferAttribute(positions, ai);
    b.fromBufferAttribute(positions, bi).sub(a);
    c.fromBufferAttribute(positions, ci).sub(a);
    const normal = b.cross(c).normalize();
    if (Math.abs(normal.y) < 0.999) kept.push(ai, bi, ci);
  }
  if (kept.length === 0 || kept.length === count) return null;
  const geometry = source.clone().setIndex(kept);
  geometry.clearGroups();
  geometry.setDrawRange(0, kept.length);
  return geometry;
}

/** GLTFLoader adds numeric suffixes to duplicate node names across storeys. */
export function floorDividerSlab(floor: THREE.Object3D) {
  const meshes = floor.getObjectsByProperty("isMesh", true) as THREE.Mesh[];
  const names = (name: string) => name.replaceAll(" ", "_").replace(/_\d+$/, "");
  return meshes.find((mesh) => {
    const name = names(mesh.name);
    return name === "Traced_structural_floor_plate" || name === "Setback_roof_terrace";
  }) ?? meshes.find((mesh) => names(mesh.name) === "Warm_limestone_concrete"
    && mesh.parent && names(mesh.parent.name) === "Floor_slab_and_circulation");
}

/** Follow the slab perimeter without tinting the top or filling its setbacks. */
export function floorDividerGeometry(slab: THREE.BufferGeometry, overhang = 0.26) {
  const sides = curtainWallSides(slab);
  if (!sides) return null;
  const outline = sides.toNonIndexed();
  sides.dispose();
  if (!outline.hasAttribute("normal")) outline.computeVertexNormals();
  const positions = outline.getAttribute("position");
  const normals = outline.getAttribute("normal");
  outline.computeBoundingBox();
  const { min, max } = outline.boundingBox!;
  if (max.y - min.y <= 0.001) {
    outline.dispose();
    return null;
  }
  const corners = new Map<string, Map<string, THREE.Vector2>>();
  const key = (i: number) => `${positions.getX(i).toFixed(5)}:${positions.getZ(i).toFixed(5)}`;
  for (let i = 0; i < positions.count; i++) {
    const at = key(i);
    const normal = new THREE.Vector2(normals.getX(i), normals.getZ(i)).normalize();
    const corner = corners.get(at) ?? new Map<string, THREE.Vector2>();
    corner.set(`${normal.x.toFixed(3)}:${normal.y.toFixed(3)}`, normal);
    corners.set(at, corner);
  }
  const offsets = new Map<string, THREE.Vector2>();
  for (const [at, corner] of corners) {
    const directions = [...corner.values()];
    const bisector = directions.reduce((sum, direction) => sum.add(direction), new THREE.Vector2()).normalize();
    const projection = Math.min(...directions.map((direction) => bisector.dot(direction)));
    offsets.set(at, bisector.multiplyScalar(overhang / Math.max(projection, 0.5)));
  }
  for (let i = 0; i < positions.count; i++) {
    const offset = offsets.get(key(i))!;
    const progress = (positions.getY(i) - min.y) / (max.y - min.y);
    positions.setXYZ(
      i,
      positions.getX(i) + offset.x,
      THREE.MathUtils.lerp(min.y - 0.10, max.y + 0.045, progress),
      positions.getZ(i) + offset.y,
    );
  }
  outline.computeBoundingBox();
  outline.computeBoundingSphere();
  return outline;
}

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

/**
 * Find separate towers above the shared podium. Slice actual triangles, rather
 * than whole-mesh bounds: a single exported mesh may contain both towers.
 * Fractions are relative to the same model bounds used by the unit-zone renderer.
 */
export function detectTowerFootprints(root: THREE.Object3D, count: number, band: { bottom: number; top: number }) {
  if (count < 2) return [];
  const box = visibleBounds(root);
  const size = box.getSize(new THREE.Vector3());
  if (box.isEmpty() || size.x <= 0 || size.y <= 0 || size.z <= 0) return [];
  const y = box.min.y + size.y * (band.bottom + (band.top - band.bottom) * 0.6);
  type Section = { x0: number; x1: number; z0: number; z1: number };
  const sections: Section[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const epsilon = size.length() * 1e-7;
  root.updateMatrixWorld(true);
  root.traverseVisible((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    const bounds = new THREE.Box3().setFromObject(mesh);
    if (y < bounds.min.y || y > bounds.max.y) return;
    const positions = mesh.geometry.getAttribute("position");
    if (!positions) return;
    const index = mesh.geometry.index;
    const length = index?.count ?? positions.count;
    for (let i = 0; i + 2 < length; i += 3) {
      a.fromBufferAttribute(positions, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(positions, index ? index.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(positions, index ? index.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld);
      if (y < Math.min(a.y, b.y, c.y) - epsilon || y > Math.max(a.y, b.y, c.y) + epsilon) continue;
      const xs: number[] = [], zs: number[] = [];
      for (const [from, to] of [[a, b], [b, c], [c, a]]) {
        if (Math.abs(from.y - y) <= epsilon) { xs.push(from.x); zs.push(from.z); }
        if ((from.y < y && to.y > y) || (from.y > y && to.y < y)) {
          const t = (y - from.y) / (to.y - from.y);
          xs.push(from.x + (to.x - from.x) * t);
          zs.push(from.z + (to.z - from.z) * t);
        }
      }
      if (xs.length) sections.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
    }
  });
  if (!sections.length) return [];

  const split = (axis: "x" | "z") => {
    const start = axis === "x" ? "x0" : "z0", end = axis === "x" ? "x1" : "z1";
    const tolerance = size[axis] * 0.005;
    const merged: [number, number][] = [];
    for (const section of [...sections].sort((s, t) => s[start] - t[start])) {
      const last = merged[merged.length - 1];
      if (last && section[start] <= last[1] + tolerance) last[1] = Math.max(last[1], section[end]);
      else merged.push([section[start], section[end]]);
    }
    const gaps = merged.slice(1).map((part, i) => ({ i, width: part[0] - merged[i][1] }))
      .filter((gap) => gap.width > size[axis] * 0.025).sort((s, t) => t.width - s.width).slice(0, count - 1);
    if (gaps.length !== count - 1) return null;
    const cuts = new Set(gaps.map((g) => g.i));
    const ranges: [number, number][] = [];
    let begin = merged[0][0];
    merged.forEach((part, i) => {
      if (cuts.has(i) || i === merged.length - 1) { ranges.push([begin, part[1]]); begin = merged[i + 1]?.[0] ?? 0; }
    });
    return { axis, ranges, score: gaps.reduce((sum, gap) => sum + gap.width / size[axis], 0) };
  };
  const candidates = [split("x"), split("z")].filter((candidate): candidate is NonNullable<typeof candidate> => !!candidate);
  const selected = candidates.sort((s, t) => t.score - s.score)[0];
  if (!selected) return [];
  return selected.ranges.map(([lo, hi]) => {
    const members = sections.filter((s) => selected.axis === "x" ? s.x1 >= lo - epsilon && s.x0 <= hi + epsilon : s.z1 >= lo - epsilon && s.z0 <= hi + epsilon);
    const region = members.reduce((bounds, s) => ({
      minX: Math.min(bounds.minX, s.x0), maxX: Math.max(bounds.maxX, s.x1),
      minZ: Math.min(bounds.minZ, s.z0), maxZ: Math.max(bounds.maxZ, s.z1),
    }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
    const { minX, maxX, minZ, maxZ } = region;
    const inset = 0.005;
    return {
      left: Math.min(0.95, Math.max(0, (minX - box.min.x) / size.x + inset)),
      right: Math.min(0.95, Math.max(0, (box.max.x - maxX) / size.x + inset)),
      back: Math.min(0.95, Math.max(0, (minZ - box.min.z) / size.z + inset)),
      front: Math.min(0.95, Math.max(0, (box.max.z - maxZ) / size.z + inset)),
    };
  });
}
