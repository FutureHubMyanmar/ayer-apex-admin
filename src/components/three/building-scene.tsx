"use client";

import { Suspense, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bounds, Edges, Html, OrbitControls, useBounds, useGLTF, useProgress } from "@react-three/drei";
import * as THREE from "three";
import { normalizeName, resolveFloorLayout } from "./layout";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildTemplate, detectFloorBand, detectTowerFootprints, findStrayMeshes, visibleBounds } from "./template";
import { useStatusColors } from "./status-colors";
import { UnitHoverLabel } from "./unit-hover-card";
import { DEFAULT_OVERLAY, type Overlay, type SceneData, type SceneUnit } from "./types";
import { arrangeSceneGroups, assignTowerFootprints, autoTowerOverlay, gridToFootprint, groupBuildingScenes, modelScaleForScenes, splitBuildingScenes, zoneStoreyHeight, type SceneGroup } from "./scene-layout";

/** Size of one floor-plan grid cell in metres */
const CELL = 4;
const GAP = 0.35;
/** Clicks that move the pointer further than this (px) were drags to rotate, not selections */
const CLICK_TOLERANCE = 5;
const HoverDock = createContext<((id: string | null) => void) | undefined>(undefined);
/**
 * drei's Html labels default to a huge z-index (~16 million), which puts them above
 * modals and the app header. Keep them below both (Mantine: header 100, modal 200).
 */
const LABEL_Z: [number, number] = [50, 0];
const LocalFloorLabels = createContext(false);

export type SceneOptions = {
  mode: "blocks" | "model";
  floorFilter: string | null;
  explode: number;
  visibleStatuses: string[];
  showMarkers: boolean;
  showLabels: boolean;
  showUnitHoverLabel?: boolean;
  autoRotate: boolean;
  ghostModel: boolean;
};

export type ModelMatch = {
  matched: number;
  unmatchedUnits: string[];
  /** True when units are drawn as zones over the model (no objects named after units) */
  zones: boolean;
  /** Floor band detected from object names, used when the building has no saved overlay */
  autoOverlay: Overlay;
};

type Props = {
  data: SceneData;
  options: SceneOptions;
  selectedId: string | null;
  highlightIds: Set<string> | null;
  onSelect: (id: string | null) => void;
  onModelMatch?: (m: ModelMatch) => void;
  onUnitHover?: (id: string | null) => void;
  paused?: boolean;
  resetKey: number;
};

export default function BuildingScene(props: Props) {
  const { data, options } = props;
  return (
    <Canvas frameloop={props.paused ? "never" : "always"} camera={{ position: [60, 45, 60], fov: 45, near: 0.1, far: 10000 }} dpr={[1, 2]} style={{ touchAction: "none" }}>
      <color attach="background" args={["#eef3f8"]} />
      <LocalEnvironment />
      <hemisphereLight args={["#ffffff", "#b0bec5", 0.8]} />
      <directionalLight position={[40, 80, 50]} intensity={1.3} />
      <directionalLight position={[-50, 30, -40]} intensity={0.35} />
      <OrbitControls makeDefault enableDamping autoRotate={options.autoRotate} autoRotateSpeed={0.8} maxPolarAngle={Math.PI / 2 - 0.02} />
      <HoverDock.Provider value={props.onUnitHover}>
        <Suspense fallback={<LoadingProgress />}>
          {options.showLabels && data.building.id !== "all" && <LabelGutter />}
          <Bounds fit clip observe margin={options.showLabels ? 1.3 : 1.15}>
            <FitOnChange resetKey={props.resetKey} trigger={`${data.building.id}-${options.mode}`} />
            {data.building.id === "all" ? <AllBuildings {...props} /> : <BuildingContent {...props} />}
          </Bounds>
        </Suspense>
      </HoverDock.Provider>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
        <circleGeometry args={[600, 64]} />
        <meshStandardMaterial color="#dfe7ee" />
      </mesh>
    </Canvas>
  );
}

/**
 * Image-based lighting generated in code (no HDR download, works offline).
 * Without it, imported models with metallic materials render almost black.
 */
function LocalEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Large models can take a while to download, so show how far along we are. */
function LoadingProgress() {
  const { progress, loaded, total } = useProgress();
  return (
    <Html center zIndexRange={LABEL_Z}>
      <div style={{ fontSize: 13, color: "#495057", background: "rgba(255,255,255,.9)", padding: "6px 12px", borderRadius: 6, whiteSpace: "nowrap" }}>
        Loading 3D model… {Math.round(progress)}%{total > 1 ? ` (${loaded}/${total})` : ""}
      </div>
    </Html>
  );
}

/** Distance (px) of floor labels from the left edge of the canvas */
const LABEL_GUTTER = 10;
const _corner = new THREE.Vector3();

type ZoneFootprint = { xMin: number; xMax: number; zMin: number; zMax: number };

function zoneFootprint(overlay: Overlay, width: number, depth: number): ZoneFootprint {
  return {
    xMin: (overlay.left - 0.5) * width,
    xMax: (0.5 - overlay.right) * width,
    zMin: (overlay.back - 0.5) * depth,
    zMax: (0.5 - overlay.front) * depth,
  };
}

/** Project floor labels into the space outside the model. */
function FloorLabel({ name, box, index = 0, count = 1, otherTower }: {
  name: string;
  box: [[number, number, number], [number, number, number]];
  index?: number;
  count?: number;
  otherTower?: ZoneFootprint;
}) {
  const local = useContext(LocalFloorLabels);
  const containerRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const calculatePosition = useCallback(
    (el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }) => {
      const [min, max] = box;
      let minX = Infinity, maxX = -Infinity, sumY = 0;
      for (let i = 0; i < 8; i++) {
        _corner.set(i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]).applyMatrix4(el.matrixWorld).project(camera);
        const screenX = (_corner.x + 1) * size.width / 2;
        minX = Math.min(minX, screenX);
        maxX = Math.max(maxX, screenX);
        sumY += (1 - _corner.y) * size.height / 2;
      }
      const middleX = (min[0] + max[0]) / 2;
      const middleZ = (min[2] + max[2]) / 2;
      const lowerY = _corner.set(middleX, min[1], middleZ).applyMatrix4(el.matrixWorld).project(camera).y;
      const upperY = _corner.set(middleX, max[1], middleZ).applyMatrix4(el.matrixWorld).project(camera).y;
      const pixels = Math.abs(upperY - lowerY) * size.height / 2;
      const stride = Math.max(1, Math.ceil(20 / Math.max(pixels, 0.01)));
      const spaced = index === count - 1 || (index % stride === 0 && count - 1 - index >= stride);
      const container = containerRef.current;
      if (container) container.style.visibility = spaced ? "visible" : "hidden";

      if (otherTower && container) {
        const dx = middleX - (otherTower.xMin + otherTower.xMax) / 2;
        const dz = middleZ - (otherTower.zMin + otherTower.zMax) / 2;
        // Place each stack on its outward screen side as the camera orbits.
        const screenDirection = _corner.set(dx, 0, dz).transformDirection(el.matrixWorld).transformDirection(camera.matrixWorldInverse).x;
        const right = (screenDirection || dx || dz) > 0;
        let edge = right ? maxX : minX;
        for (let i = 0; i < 8; i++) {
          _corner.set(i & 1 ? otherTower.xMax : otherTower.xMin, i & 2 ? max[1] : min[1], i & 4 ? otherTower.zMax : otherTower.zMin)
            .applyMatrix4(el.matrixWorld).project(camera);
          const screenX = (_corner.x + 1) * size.width / 2;
          edge = right ? Math.max(edge, screenX) : Math.min(edge, screenX);
        }
        const lineWidth = 12;
        const x = edge + (right ? 4 : -4);
        const available = (right ? size.width - x : x) - lineWidth - LABEL_GUTTER;
        container.style.flexDirection = right ? "row-reverse" : "row";
        container.style.transform = right ? "translateY(-50%)" : "translate(-100%, -50%)";
        container.style.visibility = spaced && available >= 48 ? "visible" : "hidden";
        if (labelRef.current) labelRef.current.style.maxWidth = Math.min(140, Math.max(0, available)) + "px";
        if (lineRef.current) lineRef.current.style.width = lineWidth + "px";
        return [x, sumY / 8];
      }
      const labelRight = LABEL_GUTTER + (labelRef.current?.offsetWidth ?? 0);
      if (lineRef.current) lineRef.current.style.width = `${Math.max(0, minX - labelRight - 4)}px`;
      return [local ? minX - 8 : LABEL_GUTTER, sumY / 8];
    },
    [box, local, index, count, otherTower]
  );
  return (
    <Html calculatePosition={calculatePosition} zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
      <div ref={containerRef} style={{ display: "flex", width: otherTower ? "max-content" : undefined, alignItems: "center", transform: local ? "translate(-100%, -50%)" : "translateY(-50%)" }}>
        <div
          ref={labelRef}
          title={name}
          style={{ fontSize: 11, fontWeight: 700, color: "#014F86", whiteSpace: "nowrap", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", background: "rgba(255,255,255,.9)", padding: "1px 6px", borderRadius: 4, boxShadow: "0 1px 2px rgba(0,0,0,.12)" }}
        >
          {name}
        </div>
        <div ref={lineRef} style={{ display: local && !otherTower ? "none" : undefined, flex: otherTower ? "none" : undefined, borderTop: "1px dashed rgba(1,79,134,.55)", marginLeft: otherTower ? 0 : 4 }} />
      </div>
    </Html>
  );
}

/** Shifts the rendered scene right so the floor-label column on the left has free space. */
function LabelGutter() {
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  useEffect(() => {
    const shift = Math.min(80, width * 0.12);
    camera.setViewOffset(width, height, -shift, 0, width, height);
    return () => camera.clearViewOffset();
  }, [camera, width, height]);
  return null;
}

/** Re-frames the camera when the building or view mode changes, or when "reset view" is pressed. */
function FitOnChange({ resetKey, trigger }: { resetKey: number; trigger: string }) {
  const bounds = useBounds();
  useEffect(() => {
    const t = setTimeout(() => bounds.refresh().clip().fit(), 50);
    return () => clearTimeout(t);
  }, [bounds, resetKey, trigger]);
  return null;
}

// ---------------------------------------------------------------------------
// Procedural building from the floor-plan layout
// ---------------------------------------------------------------------------

type Template = { object: THREE.Object3D; size: THREE.Vector3 };

/** A building without an uploaded model still remains visible as blocks. */
function BuildingContent(props: Props) {
  const { data, options } = props;
  if (options.mode === "model" && data.building.modelUrl) {
    return data.building.modelKind === "unit"
      ? <TemplatedBuilding {...props} url={data.building.modelUrl} />
      : <ModelBuilding {...props} url={data.building.modelUrl} />;
  }
  return <BlockBuilding {...props} />;
}

/** Arrange physical models, retaining each building's own floor plan and unit ownership. */
function AllBuildings(props: Props) {
  const scenes = useMemo(() => splitBuildingScenes(props.data), [props.data]);
  const groups = useMemo(() => groupBuildingScenes(scenes, props.options.mode, props.data.building), [scenes, props.options.mode, props.data.building]);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const bounds = useBounds();
  const reportWidth = useCallback((key: string, width: number) => {
    setWidths((old) => Math.abs((old[key] ?? 0) - width) < 0.01 ? old : { ...old, [key]: width });
  }, []);
  const layout = useMemo(() => arrangeSceneGroups(groups, widths), [groups, widths]);
  const matches = useMemo(() => new Map<string, ModelMatch>(), [groups]);
  const reportMatch = useCallback((key: string, match: ModelMatch) => {
    matches.set(key, match);
    const reports = Array.from(matches.values());
    props.onModelMatch?.({
      matched: reports.reduce((n, m) => n + m.matched, 0),
      unmatchedUnits: reports.flatMap((m) => m.unmatchedUnits),
      zones: reports.some((m) => m.zones),
      autoOverlay: DEFAULT_OVERLAY,
    });
  }, [matches, props.onModelMatch]);
  useEffect(() => {
    if (groups.length && groups.every((g) => widths[g.key] > 0)) bounds.refresh().clip().fit();
  }, [bounds, groups, widths]);

  return (
    <LocalFloorLabels.Provider value>
      <group>
        {layout.map(({ group, x }) => (
          <PlacedBuilding key={group.key} {...props} group={group} x={x} reportWidth={reportWidth} reportMatch={reportMatch} />
        ))}
      </group>
    </LocalFloorLabels.Provider>
  );
}

function PlacedBuilding({ group, x, reportWidth, reportMatch, ...props }: Props & {
  group: SceneGroup; x: number;
  reportWidth: (key: string, width: number) => void;
  reportMatch: (key: string, match: ModelMatch) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const data = useMemo<SceneData>(() => ({
    building: group.scenes[0].building,
    floors: group.scenes.flatMap((s) => s.floors),
    units: group.scenes.flatMap((s) => s.units),
    summary: {},
  }), [group]);
  const onMatch = useCallback((match: ModelMatch) => reportMatch(group.key, match), [group.key, reportMatch]);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const box = new THREE.Box3().setFromObject(ref.current);
    if (!box.isEmpty()) reportWidth(group.key, Math.max(box.getSize(new THREE.Vector3()).x, 1));
  }, [group, props.options.mode, reportWidth]);

  return (
    <group position={[x, 0, 0]}>
      <group ref={ref}>
        {group.scenes.length > 1 && data.building.modelUrl
          ? <ModelBuilding {...props} data={data} parts={group.scenes} url={data.building.modelUrl} onModelMatch={onMatch} showBuildingNames />
          : <BuildingContent {...props} data={data} onModelMatch={onMatch} />}
      </group>
      {group.scenes.length === 1 && <Html position={[0, -2, 0]} center zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#014F86", background: "rgba(255,255,255,.9)", padding: "3px 8px", borderRadius: 4, whiteSpace: "nowrap" }}>
          {group.scenes[0].building.name}
        </div>
      </Html>}
    </group>
  );
}

function BlockBuilding({ data, options, selectedId, highlightIds, onSelect, template }: Props & { template?: Template }) {
  const { layoutCols: cols, layoutRows: rows, floorHeight: fh } = data.building;
  const [hoverId, setHoverId] = useState<string | null>(null);

  const floors = useMemo(
    () =>
      data.floors.map((floor) => {
        const units = data.units.filter((u) => u.floorId === floor.id);
        const layout = resolveFloorLayout(units, cols, rows);
        const depth = Math.max(rows, ...Array.from(layout.values()).map((l) => l.y + l.d));
        const width = Math.max(cols, ...Array.from(layout.values()).map((l) => l.x + l.w));
        return { floor, units, layout, depth, width };
      }),
    [data, cols, rows]
  );
  const maxW = Math.max(cols, ...floors.map((f) => f.width));
  const maxD = Math.max(rows, ...floors.map((f) => f.depth));
  const x0 = (-maxW * CELL) / 2;
  const z0 = (-maxD * CELL) / 2;
  const unitH = fh * 0.82;

  return (
    <group>
      {floors.map(({ floor, units, layout }, i) => {
        const dim = !!options.floorFilter && options.floorFilter !== floor.id;
        const y = i * fh * (1 + options.explode);
        return (
          <group key={floor.id} position={[0, y, 0]}>
            <mesh position={[0, -0.15, 0]}>
              <boxGeometry args={[maxW * CELL + 1.2, 0.3, maxD * CELL + 1.2]} />
              <meshStandardMaterial color="#ced4da" transparent opacity={dim ? 0.04 : 0.95} depthWrite={!dim} />
            </mesh>
            {!dim && options.showLabels && (
              <FloorLabel name={floor.name} index={i} count={floors.length} box={[[x0, 0, z0], [-x0, unitH, -z0]]} />
            )}
            {units.map((u) => {
              const l = layout.get(u.id)!;
              const hidden = dim || !options.visibleStatuses.includes(u.status);
              return (
                <UnitBlock
                  key={u.id}
                  unit={u}
                  position={[x0 + (l.x + l.w / 2) * CELL, unitH / 2, z0 + (l.y + l.d / 2) * CELL]}
                  size={[Math.max(l.w * CELL - GAP, 0.5), unitH, Math.max(l.d * CELL - GAP, 0.5)]}
                  hidden={hidden}
                  selected={selectedId === u.id}
                  highlighted={!!highlightIds?.has(u.id)}
                  hovered={hoverId === u.id}
                  showMarkers={options.showMarkers}
                  showUnitHoverLabel={options.showUnitHoverLabel}
                  onHover={setHoverId}
                  onSelect={onSelect}
                  template={template}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

function UnitBlock({
  unit,
  position,
  size,
  hidden,
  selected,
  highlighted,
  hovered,
  showUnitHoverLabel = true,
  showMarkers,
  onHover,
  onSelect,
  template,
  zone,
}: {
  unit: SceneUnit;
  position: [number, number, number];
  size: [number, number, number];
  hidden: boolean;
  selected: boolean;
  highlighted: boolean;
  hovered: boolean;
  showUnitHoverLabel?: boolean;
  showMarkers: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  template?: Template;
  /** See-through outlined box drawn over a whole-building model */
  zone?: boolean;
}) {
  const { color: statusColor } = useStatusColors();
  const dockHover = useContext(HoverDock);
  const emissive = selected ? "#ffd43b" : highlighted ? "#ffffff" : hovered ? "#ffffff" : "#000000";
  const emissiveIntensity = selected ? 0.65 : highlighted ? 0.45 : hovered ? 0.25 : 0;
  const fitted = template ? fitTemplate(template, [size[0] - 0.3, size[2] - 0.3], size[1]) : null;
  // Height (from the group centre) of the visible top surface: the block's lid, or the apartment model's walls
  const top = fitted ? -size[1] / 2 + 0.12 + fitted.height : size[1] / 2;
  const markers: string[] = [];
  if (unit.flags.overdue) markers.push("#e03131");
  else if (unit.flags.unpaid) markers.push("#fab005");
  if (unit.flags.maintenance) markers.push(unit.flags.urgent ? "#d9480f" : "#fd7e14");
  if (unit.flags.complaints) markers.push("#9c36b5");

  const handlers = hidden
    ? { raycast: () => null }
    : {
        onPointerOver: (e: ThreeEvent<PointerEvent>) => (e.stopPropagation(), onHover(unit.id), dockHover?.(unit.id), (document.body.style.cursor = "pointer")),
        onPointerOut: () => (onHover(null), dockHover?.(null), (document.body.style.cursor = "auto")),
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta <= CLICK_TOLERANCE) onSelect(unit.id);
        },
      };

  return (
    <group position={position}>
      {template ? (
        // Apartment model sitting on a status-coloured floor plate
        <group position={[0, -size[1] / 2, 0]}>
          <mesh position={[0, 0.06, 0]} {...handlers}>
            <boxGeometry args={[size[0], 0.12, size[2]]} />
            <meshStandardMaterial color={statusColor(unit.status)} emissive={emissive} emissiveIntensity={emissiveIntensity} transparent opacity={hidden ? 0.06 : 0.95} depthWrite={!hidden} />
          </mesh>
          {!hidden && fitted && (
            // Stand the model on top of the 0.12 m plate, not inside it
            <group position={[0, 0.12, 0]}>
              <TemplateInstance template={template} scale={fitted.scale} rotate={fitted.rotate} handlers={handlers} />
            </group>
          )}
          {!hidden && (selected || hovered || highlighted) && (
            <mesh position={[0, size[1] / 2, 0]} raycast={() => null}>
              <boxGeometry args={size} />
              <meshBasicMaterial color={selected ? "#ffd43b" : "#ffffff"} transparent opacity={0.18} depthWrite={false} />
            </mesh>
          )}
        </group>
      ) : (
        <mesh {...handlers}>
          <boxGeometry args={size} />
          <meshStandardMaterial
            color={statusColor(unit.status)}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent
            opacity={hidden ? (zone ? 0 : 0.06) : zone ? (selected ? 0.75 : hovered || highlighted ? 0.62 : 0.45) : 0.92}
            depthWrite={!hidden && !zone}
            roughness={0.55}
          />
          {zone && !hidden && <Edges color={selected ? "#ffd43b" : "#ffffff"} />}
        </mesh>
      )}
      {!hidden && showMarkers &&
        markers.map((c, i) => (
          // Pins stand on the unit's front-left corner so they read as attached to it
          <MarkerPin key={i} color={c} position={[-size[0] / 2 + 0.3 + i * 0.34, top, size[2] / 2 - 0.3]} />
        ))}
      {showUnitHoverLabel && !dockHover && !hidden && (hovered || selected) && (
        <UnitHoverLabel unit={unit} position={[0, top + 0.9, 0]} zIndexRange={LABEL_Z} />
      )}
    </group>
  );
}

/** Small map-pin standing on a unit: thin stem with a coloured head. */
function MarkerPin({ color, position }: { color: string; position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.02, 0.02, 0.28, 8]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
      <mesh position={[0, 0.34, 0]} raycast={() => null}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Uploaded apartment model repeated in every unit of the floor-plan layout
// ---------------------------------------------------------------------------

function TemplatedBuilding(props: Props & { url: string }) {
  const gltf = useGLTF(props.url, "/draco/");
  const template = useMemo<Template>(() => buildTemplate(gltf.scene), [gltf]);
  return <BlockBuilding {...props} template={template} />;
}

/** Scale (and whether to turn it 90°) so the apartment model fits a unit's footprint and storey height. */
function fitTemplate(template: Template, [fw, fd]: [number, number], maxHeight: number) {
  const { x: mx, y: my, z: mz } = template.size;
  const fit = (w: number, d: number) => Math.min(fw / w, fd / d, maxHeight / Math.max(my, 1e-6));
  const straight = fit(mx, mz);
  const turned = fit(mz, mx);
  const rotate = turned > straight;
  const scale = rotate ? turned : straight;
  return { scale, rotate, height: my * scale };
}

/** One copy of the apartment model. clone() shares geometry and materials, so copies are cheap on GPU memory. */
function TemplateInstance({
  template,
  scale,
  rotate,
  handlers,
}: {
  template: Template;
  scale: number;
  rotate: boolean;
  handlers: Record<string, unknown>;
}) {
  const object = useMemo(() => template.object.clone(true), [template]);
  return <primitive object={object} scale={scale} rotation={[0, rotate ? Math.PI / 2 : 0, 0]} {...handlers} />;
}

// ---------------------------------------------------------------------------
// Uploaded .glb model: objects named after unit numbers are coloured by status
// ---------------------------------------------------------------------------

function ModelBuilding({ data, options, selectedId, highlightIds, onSelect, onModelMatch, url, parts, showBuildingNames }: Props & { url: string; parts?: SceneData[]; showBuildingNames?: boolean }) {
  // Draco decoder is served from /public/draco so compressed models also load offline
  const gltf = useGLTF(url, "/draco/");
  const { color: statusColor } = useStatusColors();
  const [hoverId, setHoverId] = useState<string | null>(null);
  const dockHover = useContext(HoverDock);
  const hoverAnchor = useRef<THREE.Group>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set());
  const matchedCount = matchedIds.size;
  const sourceScenes = useMemo(() => parts ?? [data], [parts, data]);

  const byName = useMemo(() => new Map(data.units.map((u) => [normalizeName(u.unitNumber), u])), [data.units]);

  // Clone, hide floating light panels / stray leftovers, then ground and centre the model once per file
  const { root, size, autoOverlay: modelOverlay } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    findStrayMeshes(scene).forEach((m) => (m.visible = false));
    const band = detectFloorBand(scene);
    const box = visibleBounds(scene);
    const center = box.getCenter(new THREE.Vector3());
    scene.position.set(-center.x, -box.min.y, -center.z);
    const group = new THREE.Group();
    group.add(scene);
    return { root: group, size: box.getSize(new THREE.Vector3()), autoOverlay: { ...DEFAULT_OVERLAY, ...band } };
  }, [gltf]);

  const towerCount = parts ? sourceScenes.length : data.siteTower?.count ?? 1;
  const towerIndex = data.siteTower?.index ?? 0;
  const towerRegions = useMemo(() => detectTowerFootprints(root, towerCount, modelOverlay), [root, towerCount, modelOverlay]);
  const autoOverlay = useMemo(() => parts ? modelOverlay : autoTowerOverlay(modelOverlay, towerIndex, towerCount, towerRegions), [parts, modelOverlay, towerIndex, towerCount, towerRegions]);
  const scenes = useMemo(() => assignTowerFootprints(sourceScenes, autoOverlay, towerRegions), [sourceScenes, autoOverlay, towerRegions]);
  // Each building owns its own footprint, even when two towers share one GLB.
  const zoneScenes = scenes.filter((scene) => scene.units.length > 0 && !scene.units.some((u) => matchedIds.has(u.id)));
  const zones = zoneScenes.length > 0;
  const scale = modelScaleForScenes(scenes, size.y, autoOverlay);

  // Tag meshes with the unit they belong to (the mesh or any ancestor named like a unit number)
  useEffect(() => {
    const found = new Set<string>();
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      let node: THREE.Object3D | null = mesh;
      let unit: SceneUnit | undefined;
      while (node && !unit) {
        unit = node.name ? byName.get(normalizeName(node.name)) : undefined;
        node = node.parent;
      }
      if (!mesh.userData.originalMaterial) mesh.userData.originalMaterial = mesh.material;
      mesh.userData.unitId = unit?.id ?? null;
      if (unit) found.add(unit.id);
    });
    setMatchedIds(found);
    onModelMatch?.({
      matched: found.size,
      unmatchedUnits: data.units.filter((u) => !found.has(u.id)).map((u) => u.unitNumber),
      zones: scenes.some((scene) => scene.units.length > 0 && !scene.units.some((u) => found.has(u.id))),
      autoOverlay,
    });
  }, [root, byName, data.units, onModelMatch, autoOverlay, scenes]);

  // Apply status colours / highlight / filters
  useEffect(() => {
    const units = new Map(data.units.map((u) => [u.id, u]));
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const unit = mesh.userData.unitId ? units.get(mesh.userData.unitId) : undefined;
      if (!unit) {
        // Fade the rest of the building so unit objects / zones inside it stay visible
        if (options.ghostModel && (matchedCount > 0 || zones)) {
          if (!mesh.userData.ghostMaterial) {
            const m = (Array.isArray(mesh.userData.originalMaterial) ? mesh.userData.originalMaterial[0] : mesh.userData.originalMaterial).clone();
            m.transparent = true;
            m.depthWrite = false;
            mesh.userData.ghostMaterial = m;
          }
          mesh.userData.ghostMaterial.opacity = zones ? 0.28 : 0.18;
          mesh.material = mesh.userData.ghostMaterial;
        } else {
          mesh.material = mesh.userData.originalMaterial;
        }
        return;
      }
      if (!mesh.userData.statusMaterial) mesh.userData.statusMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55, transparent: true });
      const m = mesh.userData.statusMaterial as THREE.MeshStandardMaterial;
      const hidden = (!!options.floorFilter && options.floorFilter !== unit.floorId) || !options.visibleStatuses.includes(unit.status);
      const selected = selectedId === unit.id;
      const lit = selected || highlightIds?.has(unit.id) || hoverId === unit.id;
      m.color.set(statusColor(unit.status));
      m.emissive.set(selected ? "#ffd43b" : lit ? "#ffffff" : "#000000");
      m.emissiveIntensity = selected ? 0.65 : lit ? 0.35 : 0;
      m.opacity = hidden ? 0.06 : 0.95;
      m.depthWrite = !hidden;
      mesh.material = m;
      mesh.userData.hidden = hidden;
    });
  }, [root, data.units, options.floorFilter, options.visibleStatuses, options.ghostModel, matchedCount, zones, selectedId, highlightIds, hoverId, statusColor]);

  const unitAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const id = e.object.userData.unitId as string | null;
    return id && !e.object.userData.hidden ? id : null;
  };

  const showUnitHoverLabel = options.showUnitHoverLabel !== false && !dockHover;
  const hoveredUnit = showUnitHoverLabel && data.units.find((unit) => unit.id === hoverId
    && (!options.floorFilter || options.floorFilter === unit.floorId)
    && options.visibleStatuses.includes(unit.status));

  return (
    <group>
      <primitive
        key="model"
        object={root}
        scale={scale}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          const id = unitAt(e);
          if (id) e.stopPropagation();
          if (id || hoverId) dockHover?.(id);
          if (id && showUnitHoverLabel) hoverAnchor.current?.position.copy(e.point);
          setHoverId(id);
          document.body.style.cursor = id ? "pointer" : "auto";
        }}
        onPointerOut={() => {
          if (hoverId) dockHover?.(null);
          setHoverId(null);
          document.body.style.cursor = "auto";
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          const id = unitAt(e);
          if (!id) return;
          e.stopPropagation();
          if (e.delta <= CLICK_TOLERANCE) onSelect(id);
        }}
      />
      {zoneScenes.map((scene) => {
        const other = scenes.length === 2 ? scenes.find((tower) => tower !== scene) : undefined;
        return (
          <UnitZones key={scene.building.id} data={scene} options={options} size={size} scale={scale}
            overlay={scene.building.modelOverlay ?? autoOverlay}
            otherTower={other && zoneFootprint(other.building.modelOverlay ?? autoOverlay, size.x * scale, size.z * scale)}
            selectedId={selectedId} highlightIds={highlightIds} onSelect={onSelect} />
        );
      })}
      {showBuildingNames && scenes.map((scene) => {
        const overlay = scene.building.modelOverlay ?? autoOverlay;
        return (
          <Html key={scene.building.id} position={[(overlay.left - overlay.right) * size.x * scale / 2, -2, (overlay.back - overlay.front) * size.z * scale / 2]} center zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#014F86", background: "rgba(255,255,255,.9)", padding: "3px 8px", borderRadius: 4, whiteSpace: "nowrap" }}>{scene.building.name}</div>
          </Html>
        );
      })}
      <group ref={hoverAnchor}>
        {hoveredUnit && <UnitHoverLabel unit={hoveredUnit} position={[0, 0.9, 0]} zIndexRange={LABEL_Z} />}
      </group>
    </group>
  );
}

/** Units drawn as see-through status boxes on a whole-building model, one storey per floor inside the overlay band. */
function UnitZones({
  data,
  options,
  size,
  scale,
  overlay,
  otherTower,
  selectedId,
  highlightIds,
  onSelect,
}: Pick<Props, "data" | "options" | "selectedId" | "highlightIds" | "onSelect"> & { size: THREE.Vector3; scale: number; overlay: Overlay; otherTower?: ZoneFootprint }) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const { layoutCols: cols, layoutRows: rows } = data.building;
  const fh = zoneStoreyHeight(size.y, scale, overlay, data.floors.length);
  const { xMin, xMax, zMin, zMax } = zoneFootprint(overlay, size.x * scale, size.z * scale);
  const base = overlay.bottom * size.y * scale;

  const floors = useMemo(
    () =>
      data.floors.map((floor) => {
        const units = data.units.filter((u) => u.floorId === floor.id);
        const layout = resolveFloorLayout(units, cols, rows);
        // Auto-placed units can spill past the last row; squeeze them into the footprint too
        const usedRows = Math.max(rows, ...Array.from(layout.values()).map((l) => l.y + l.d));
        return { floor, units, layout, usedRows };
      }),
    [data, cols, rows]
  );

  return (
    <group>
      {floors.map(({ floor, units, layout, usedRows }, i) => {
        const dim = !!options.floorFilter && options.floorFilter !== floor.id;
        const y = base + i * fh;
        return (
          <group key={floor.id}>
            {!dim && options.showLabels && (
              <FloorLabel name={floor.name} index={i} count={floors.length} otherTower={otherTower} box={[[xMin, y, zMin], [xMax, y + fh, zMax]]} />
            )}
            {units.map((u) => {
              const r = gridToFootprint(layout.get(u.id)!, cols, usedRows, overlay.rotation);
              const x0 = xMin + r.x0 * (xMax - xMin);
              const x1 = xMin + r.x1 * (xMax - xMin);
              const z0 = zMin + r.z0 * (zMax - zMin);
              const z1 = zMin + r.z1 * (zMax - zMin);
              const h = fh * 0.86;
              return (
                <UnitBlock
                  key={u.id}
                  zone
                  unit={u}
                  position={[(x0 + x1) / 2, y + fh * 0.07 + h / 2, (z0 + z1) / 2]}
                  size={[Math.max(x1 - x0 - 0.15, 0.3), h, Math.max(z1 - z0 - 0.15, 0.3)]}
                  hidden={dim || !options.visibleStatuses.includes(u.status)}
                  selected={selectedId === u.id}
                  highlighted={!!highlightIds?.has(u.id)}
                  hovered={hoverId === u.id}
                  showMarkers={options.showMarkers}
                  showUnitHoverLabel={options.showUnitHoverLabel}
                  onHover={setHoverId}
                  onSelect={onSelect}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
}
