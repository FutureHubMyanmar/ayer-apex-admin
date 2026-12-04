import { createContext, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createInteriorPlan, INTERIOR_WALL_COLOR } from "./unit-interior-plan";
import { useStatusColors } from "./status-colors";
import { statusGlazing, type InteriorVolume } from "./scene-layout";
import { curtainWallSides } from "./template";

export const DaylightGlazingTexture = createContext<THREE.Texture | null>(null);

export function DaylightGlazing({ children }: { children: ReactNode }) {
  const texture = useTexture("/exteriors/daylight-glazing.jpg");
  useLayoutEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }, [texture]);
  return <DaylightGlazingTexture.Provider value={texture}>{children}</DaylightGlazingTexture.Provider>;
}

/** Restyle the nighttime curtain wall without changing its geometry or unit mapping. */
export function applyDaylightFinishes(root: THREE.Object3D, glazing: THREE.Texture) {
  const materials = new Map<THREE.Material, THREE.Material>();
  const geometries: THREE.BufferGeometry[] = [];
  const towers = new Map<string, { bounds?: THREE.Box3; landings: number[] }>();
  const pools: THREE.Box3[] = [];
  let poolBasin: THREE.MeshStandardMaterial | undefined;
  let transparentFacades = false;
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !(mesh.material instanceof THREE.MeshStandardMaterial)) return;
    const original = mesh.material;
    const name = original.name;
    if (/^(?:Central_Pool_Skydeck|Swimming_Pool(?:_Water)?)$/i.test(mesh.name)) {
      pools.push(new THREE.Box3().setFromObject(mesh));
      poolBasin ??= new THREE.MeshStandardMaterial({ color: "#297786", roughness: 0.48 });
      mesh.material = poolBasin;
      mesh.visible = true;
      mesh.receiveShadow = true;
      return;
    }
    const tower = /^(Tower_[^_]+)_(Facade|Floor_\d+_Slab)$/i.exec(mesh.name);
    if (tower) {
      const feature = towers.get(tower[1]) ?? { landings: [] };
      const box = new THREE.Box3().setFromObject(mesh);
      if (tower[2].toLowerCase() === "facade") feature.bounds = box;
      else feature.landings.push(box.max.y);
      towers.set(tower[1], feature);
    }
    if (name === "Warm_Interior_Lights") {
      mesh.visible = false;
      return;
    }
    mesh.castShadow = !original.transparent;
    mesh.receiveShadow = true;
    const curtain = name === "Curtain_Wall_Glass" || name === "Architectural_Glass";
    if (!curtain && name !== "Balcony_Railing_Glass" && name !== "Architectural_Concrete" && name !== "Structural_Frame") return;
    transparentFacades ||= name === "Architectural_Glass";

    let material = materials.get(original);
    if (!material) {
      const finish = original.clone();
      switch (name) {
        case "Architectural_Glass":
          finish.map = glazing;
          finish.color.set("#92afbf");
          finish.metalness = 0.14;
          finish.roughness = 0.27;
          finish.transparent = true;
          finish.opacity = 0.44;
          finish.depthWrite = false;
          finish.side = THREE.FrontSide;
          break;
        case "Curtain_Wall_Glass":
          finish.map = glazing;
          finish.color.set("#e2edf5");
          finish.roughness = 0.34;
          finish.metalness = 0.25;
          break;
        case "Balcony_Railing_Glass":
          finish.color.set("#6f8f9f");
          finish.roughness = 0.24;
          finish.metalness = 0.16;
          finish.opacity = 0.65;
          finish.depthWrite = false;
          break;
        case "Architectural_Concrete":
        case "Structural_Frame":
          finish.color.set("#827a70");
          finish.metalness = 0.03;
          finish.roughness = 0.78;
          break;
      }
      materials.set(original, finish);
      material = finish;
    }
    mesh.material = material;

    if (!curtain) return;
    // The imported podium glass ends at the same plane as the market deck slab.
    const sideGeometry = /facade|curtain.?wall/i.test(mesh.name) ? curtainWallSides(mesh.geometry) : null;
    const needsUV = !mesh.geometry.hasAttribute("uv");
    if (!sideGeometry && !needsUV) return;
    const geometry = sideGeometry ?? mesh.geometry.clone();
    // Wrap the unwrapped curtain walls on all four vertical faces.
    if (needsUV) {
      const position = geometry.getAttribute("position");
      const normal = geometry.getAttribute("normal");
      const uv = new Float32Array(position.count * 2);
      for (let i = 0; i < position.count; i++) {
        const side = normal && Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i));
        uv[i * 2] = (side ? position.getZ(i) : position.getX(i)) / 4.3;
        uv[i * 2 + 1] = (position.getY(i) - (name === "Architectural_Glass" ? 10.5 : 10.8)) / 3.5;
      }
      geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    mesh.geometry = geometry;
    geometries.push(geometry);
  });

  return {
    transparentFacades,
    pools,
    balconies: Array.from(towers.values()).flatMap(({ bounds, landings }) =>
      bounds && landings.length > 0 ? [{ bounds, landings }] : []),
    dispose: () => {
      materials.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      poolBasin?.dispose();
    },
  };
}

type Point = [number, number, number];
type Box = { position: Point; size: Point; color?: string };
const skipRaycast = () => null;
const finishes = {
  concrete: { color: "#a69d8d", roughness: 0.8 },
  soffit: { color: "#5e584f", roughness: 0.85 },
  metal: { color: "#49545c", roughness: 0.58, metalness: 0.35 },
  railing: { color: "#a9c8d5", roughness: 0.26, metalness: 0.22 },
  railingGlass: { color: "#688797", roughness: 0.27, transparent: true, opacity: 0.28, depthWrite: false },
  stone: { color: "#b2aaa0", roughness: 0.86 },
  interior: { color: "#ffffff", roughness: 0.88, emissive: "#614a3b", emissiveIntensity: 0.23 },
};

function FacadeParts({ boxes, finish, opacity }: { boxes: Box[]; finish: keyof typeof finishes | "unitStatus"; opacity?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!instances) return;
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    boxes.forEach(({ size: [w, h, d], position: [x, y, z], color }, i) => {
      matrix.makeScale(w, h, d).setPosition(x, y, z);
      instances.setMatrixAt(i, matrix);
      if (color) instances.setColorAt(i, tint.set(color));
    });
    instances.instanceMatrix.needsUpdate = true;
    if (instances.instanceColor) instances.instanceColor.needsUpdate = true;
    instances.computeBoundingBox();
    instances.computeBoundingSphere();
    invalidate();
  }, [boxes, invalidate]);

  if (!boxes.length) return null;

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, boxes.length]} raycast={skipRaycast}
      castShadow={finish === "concrete" || finish === "stone"} receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      {finish === "unitStatus" ? <meshBasicMaterial toneMapped={false} /> : (
        <meshStandardMaterial {...finishes[finish]} {...(opacity !== undefined && opacity < 1 ? { opacity, transparent: true, depthWrite: false } : {})} />
      )}
    </instancedMesh>
  );
}

export function DaylightBalconies({ towers, scale }: {
  towers: { bounds: THREE.Box3; landings: number[] }[]; scale: number;
}) {
  const { deck, trim, guard, core } = useMemo(() => {
    const deck: Box[] = [];
    const trim: Box[] = [];
    const guard: Box[] = [];
    const core: Box[] = [];
    for (const { bounds: { min, max }, landings } of towers) {
      const width = max.x - min.x;
      const depth = max.z - min.z;
      const centerX = (min.x + max.x) / 2;
      const centerZ = (min.z + max.z) / 2;
      const height = max.y - min.y;
      core.push({ position: [centerX, min.y + height / 2, centerZ], size: [width * 0.61, height, depth * 0.13] });
      for (const y of landings) {
        deck.push({ position: [centerX, y - 0.16, centerZ], size: [width + 1.7, 0.30, depth + 1.7] });
        for (const side of [-1, 1]) {
          trim.push(
            { position: [centerX, y + 0.83, centerZ + side * (depth / 2 + 0.76)], size: [width + 1.63, 0.075, 0.11] },
            { position: [centerX + side * (width / 2 + 0.76), y + 0.83, centerZ], size: [0.11, 0.075, depth + 1.63] },
          );
          guard.push(
            { position: [centerX, y + 0.42, centerZ + side * (depth / 2 + 0.76)], size: [width + 1.51, 0.78, 0.045] },
            { position: [centerX + side * (width / 2 + 0.76), y + 0.42, centerZ], size: [0.045, 0.78, depth + 1.51] },
          );
        }
      }
      for (const side of [-1, 1]) {
        for (const fraction of [-0.49, -0.30, -0.10, 0.10, 0.30, 0.49]) {
          trim.push(
            { position: [centerX + width * fraction, min.y + height / 2, centerZ + side * depth / 2], size: [0.17, height, 0.16] },
            { position: [centerX + side * width / 2, min.y + height / 2, centerZ + depth * fraction], size: [0.16, height, 0.17] },
          );
        }
        for (const division of [-0.19, 0.19]) {
          trim.push(
            { position: [centerX + width * division, min.y + height / 2, centerZ + side * depth / 2], size: [0.58, height, 0.33] },
            { position: [centerX + side * width / 2, min.y + height / 2, centerZ + depth * division], size: [0.33, height, 0.58] },
          );
        }
      }
    }
    return { deck, trim, guard, core };
  }, [towers]);
  return <group scale={scale}>
    <FacadeParts boxes={deck} finish="soffit" />
    <FacadeParts boxes={trim} finish="metal" />
    <FacadeParts boxes={guard} finish="railingGlass" />
    <FacadeParts boxes={core} finish="concrete" />
  </group>;
}

export function DaylightStatusGlazing({ floors, visibleStatuses }: { floors: InteriorVolume[][]; visibleStatuses: string[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const { color: statusColor } = useStatusColors();
  const panes = useMemo(() => floors.flatMap((rooms) => statusGlazing(rooms, visibleStatuses)), [floors, visibleStatuses]);

  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!instances) return;
    const transform = new THREE.Object3D();
    const tint = new THREE.Color();
    panes.forEach(({ position, width, height, rotation, status }, index) => {
      transform.position.set(...position);
      transform.rotation.set(0, rotation, 0);
      transform.scale.set(width, height, 1);
      transform.updateMatrix();
      instances.setMatrixAt(index, transform.matrix);
      instances.setColorAt(index, tint.set(statusColor(status)));
    });
    instances.instanceMatrix.needsUpdate = true;
    if (instances.instanceColor) instances.instanceColor.needsUpdate = true;
    instances.computeBoundingSphere();
    invalidate();
  }, [panes, statusColor, invalidate]);

  if (!panes.length) return null;

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, panes.length]} raycast={skipRaycast} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial transparent opacity={0.56} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

export function DaylightInteriors({ rooms, wallOpacity = 1 }: { rooms: InteriorVolume[]; wallOpacity?: number }) {
  const { color: statusColor } = useStatusColors();
  const { partitions, details, statusFloors } = useMemo(() => {
    const partitions: Box[] = [];
    const details: Box[] = [];
    const statusFloors: Box[] = [];
    for (const { unit, position: [x, y, z], size: [w, h, d] } of rooms) {
      const floor = y - h / 2;
      const plan = createInteriorPlan(unit);
      const sx = w * 0.82 / plan.width;
      const sz = d * 0.84 / plan.depth;
      const sy = h / 2.6;
      // Keep the top below the furnishings and give the exposed edge enough height to read from street level.
      const floorThickness = Math.min(0.28, h * 0.105);
      statusFloors.push({
        position: [x, floor + Math.min(0.13, h * 0.05) - floorThickness / 2, z],
        size: [w * 0.98, floorThickness, d * 0.98],
        color: statusColor(unit.status),
      });
      partitions.push(
        { position: [x, floor + h * 0.42, z - d * 0.14], size: [w * 0.65, h * 0.84, 0.10], color: "#b4a493" },
        { position: [x - w * 0.41, floor + h * 0.38, z], size: [0.10, h * 0.76, d * 0.61], color: "#b4a493" },
      );
      for (const { position: [px, py, pz], size: [pw, ph, pd], color, shape } of plan.parts) {
        if (shape !== "box" || py < 0.09 || ph < 0.07 || pw * pd < 0.16) continue;
        const boxes = color === INTERIOR_WALL_COLOR ? partitions : details;
        boxes.push({ position: [x + px * sx, floor + py * sy, z + pz * sz],
          size: [pw * sx, ph * sy, pd * sz], color });
      }
    }
    return { partitions, details, statusFloors };
  }, [rooms, statusColor]);
  return <>
    <FacadeParts boxes={statusFloors} finish="unitStatus" />
    <FacadeParts boxes={details} finish="interior" />
    <FacadeParts boxes={partitions} finish="interior" opacity={wallOpacity} />
  </>;
}

const poolVertex = /* glsl */ `
  varying vec2 waterUv;
  void main() {
    waterUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const poolFragment = /* glsl */ `
  varying vec2 waterUv;
  void main() {
    vec2 p = waterUv;
    float ripples = sin(112.0 * p.x + 4.2 * sin(68.0 * p.y)) *
      cos(96.0 * p.y - 5.2 * sin(48.0 * p.x));
    float light = smoothstep(0.22, 0.96, ripples);
    float depth = min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y));
    vec3 water = mix(vec3(0.060, 0.61, 0.69), vec3(0.009, 0.31, 0.46), smoothstep(0.0, 0.45, depth));
    water += vec3(0.13, 0.20, 0.18) * light;
    gl_FragColor = vec4(water, 1.0);
    #include <colorspace_fragment>
  }
`;

export function DaylightPool({ bounds: { min, max }, scale }: { bounds: THREE.Box3; scale: number }) {
  const width = max.x - min.x;
  const length = max.z - min.z;
  const x = (min.x + max.x) / 2;
  const z = (min.z + max.z) / 2;
  const rim = Math.min(0.45, width * 0.08, length * 0.08);
  const coping = useMemo(() => {
    const parts: Box[] = [];
    for (const side of [-1, 1]) {
      parts.push(
        { position: [x, max.y + 0.045, z + side * (length - rim) / 2], size: [width, 0.14, rim] },
        { position: [x + side * (width - rim) / 2, max.y + 0.045, z], size: [rim, 0.14, length - 2 * rim] },
      );
    }
    return parts;
  }, [width, length, x, z, rim, max.y]);

  return <group scale={scale}>
    <mesh name="SkydeckWater" position={[x, max.y + 0.012, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={skipRaycast}>
      <planeGeometry args={[width - rim, length - rim]} />
      <shaderMaterial vertexShader={poolVertex} fragmentShader={poolFragment} />
    </mesh>
    <FacadeParts boxes={coping} finish="stone" />
  </group>;
}

export function DaylightFacade({ width, depth, storeyHeight, storeyCount, spacing, activeFloor }: {
  width: number;
  depth: number;
  storeyHeight: number;
  storeyCount: number;
  spacing: number;
  activeFloor?: number;
}) {
  const parts = useMemo(() => {
    type ExteriorFinish = Exclude<keyof typeof finishes, "interior" | "railingGlass">;
    const pieces: Record<ExteriorFinish, Box[]> = { concrete: [], soffit: [], metal: [], railing: [], stone: [] };
    const add = (finish: ExteriorFinish, position: Point, size: Point) => pieces[finish].push({ position, size });
    const span = width + 1.5;
    const length = depth + 1.5;
    const windowHeight = storeyHeight * 0.82;
    const bayCount = Math.max(2, Math.ceil(width / 2));
    const sideBayCount = Math.max(2, Math.ceil(depth / 2));

    for (let floor = 0; floor < storeyCount; floor++) {
      if (activeFloor !== undefined && floor !== activeFloor) continue;
      const y = floor * storeyHeight * (1 + spacing);
      add("concrete", [0, y - 0.1, 0], [span, 0.26, length]);
      add("soffit", [0, y - 0.23, 0], [span - 0.13, 0.12, length - 0.13]);
      // The projecting cornice and darker lintel give each recessed window a shadow line.
      add("soffit", [0, y + windowHeight - 0.02, 0], [width + 0.2, 0.21, depth + 0.2]);
      add("concrete", [0, y + windowHeight + 0.15, 0], [span, 0.17, length]);

      for (const side of [-1, 1]) {
        const railHeight = Math.min(0.82, storeyHeight * 0.27);
        add("railing", [0, y + railHeight / 2, side * (length / 2 - 0.12)], [span - 0.14, railHeight, 0.055]);
        add("railing", [side * (span / 2 - 0.12), y + railHeight / 2, 0], [0.055, railHeight, length - 0.14]);
        add("metal", [0, y + railHeight, side * (length / 2 - 0.12)], [span - 0.13, 0.045, 0.085]);
        add("metal", [side * (span / 2 - 0.12), y + railHeight, 0], [0.085, 0.045, length - 0.13]);

        for (let bay = 0; bay <= bayCount; bay++) {
          add("metal", [(bay / bayCount - 0.5) * (width - 0.25), y + windowHeight / 2, side * (depth / 2 - 0.1)],
            [0.075, windowHeight, 0.14]);
        }
        for (let bay = 0; bay <= sideBayCount; bay++) {
          add("metal", [side * (width / 2 - 0.1), y + windowHeight / 2, (bay / sideBayCount - 0.5) * (depth - 0.25)],
            [0.14, windowHeight, 0.075]);
        }
      }
      for (const side of [-1, 1]) {
        add("concrete", [side * width * 0.205, y + windowHeight / 2, 0], [0.34, windowHeight + 0.12, depth + 0.14]);
      }
    }

    if (activeFloor === undefined) {
      const roof = (storeyCount - 1) * storeyHeight * (1 + spacing) + windowHeight + 0.25;
      add("stone", [0, -0.27, 0], [width + 3.2, 0.26, depth + 3.7]);
      const entrance = Math.min(width * 0.42, 7.8);
      add("concrete", [0, windowHeight * 0.76, depth / 2 + 1.07], [entrance, 0.22, 2.35]);
      for (const side of [-1, 1]) {
        add("stone", [side * (entrance / 2 - 0.18), windowHeight * 0.36, depth / 2 + 1.65],
          [0.23, windowHeight * 0.76, 0.23]);
      }
      add("concrete", [0, roof + 0.18, 0], [width + 0.15, 0.45, depth + 0.15]);
      add("stone", [0, roof + 0.47, -depth * 0.08], [width * 0.64, 0.38, depth * 0.62]);
    }
    return pieces;
  }, [width, depth, storeyHeight, storeyCount, spacing, activeFloor]);

  return (
    <>
      {Object.entries(parts).map(([finish, boxes]) => <FacadeParts key={finish} boxes={boxes} finish={finish as keyof typeof finishes} />)}
    </>
  );
}

const surfaceVertex = /* glsl */ `
  varying vec2 local;
  void main() {
    local = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const surfaceFragment = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  uniform float viewportWidth;
  varying vec2 local;
  void main() {
    float fade = 1.0 - smoothstep(0.22, 1.0, length(local));
    float x = gl_FragCoord.x / viewportWidth;
    float edges = smoothstep(0.0, 0.13, x) * (1.0 - smoothstep(0.87, 1.0, x));
    gl_FragColor = vec4(color, fade * strength * edges);
    #include <colorspace_fragment>
  }
`;

export function DaylightSurface({ width = 240, depth = 210, position = [0, -0.4, 0], shadow = false }: {
  width?: number;
  depth?: number;
  position?: Point;
  shadow?: boolean;
}) {
  const viewportWidth = useThree((state) => Math.max(1, state.size.width * state.viewport.dpr));
  const uniforms = useMemo(() => ({
    color: { value: new THREE.Color(shadow ? "#394b58" : "#d4d5cd") },
    strength: { value: shadow ? 0.28 : 0.92 },
    viewportWidth: { value: viewportWidth },
  }), [shadow, viewportWidth]);

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={shadow ? -1 : -2} raycast={skipRaycast}>
      <planeGeometry args={[width, depth]} />
      <shaderMaterial uniforms={uniforms} vertexShader={surfaceVertex} fragmentShader={surfaceFragment}
        transparent depthWrite={false} />
    </mesh>
  );
}
