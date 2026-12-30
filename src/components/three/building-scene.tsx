"use client";

import { Suspense, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bounds, Edges, OrbitControls, useBounds, useGLTF, useProgress } from "@react-three/drei";
import { Html } from "./scene-html";
import { Button, Center, Stack, Text } from "@mantine/core";
import * as THREE from "three";
import { useTranslation } from "@/hooks/useTranslation";
import { canvasEvents } from "./canvas-events";
import { SceneBoundary } from "./scene-boundary";
import { DaylightBalconies, DaylightFacade, DaylightGlazing, DaylightGlazingTexture, DaylightInteriors, DaylightPool, DaylightStatusGlazing, DaylightSurface, applyDaylightFinishes } from "./daylight-facade";
import { normalizeName, resolveFloorLayout } from "./layout";
import { matchModelTowers, readModelTowers } from "./model-layout";
import { createResidenceExterior } from "./residence-exterior";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildTemplate, createTranslucentMaterials, detectFloorBand, detectTowerFootprints, findStrayMeshes, floorDividerGeometry, floorDividerSlab, visibleBounds } from "./template";
import { useStatusColors } from "./status-colors";
import { DEFAULT_OVERLAY, type Overlay, type SceneData, type SceneUnit } from "./types";
import { arrangeSceneGroups, assignTowerFootprints, autoTowerOverlay, gridToFootprint, groupBuildingScenes, modelScaleForScenes, splitBuildingScenes, zoneStoreyHeight, type InteriorVolume, type SceneGroup } from "./scene-layout";

/** Size of one floor-plan grid cell in metres */
const CELL = 4;
const GAP = 0.35;
const INTERIOR_OPACITY = 0.82;
/** Clicks that move the pointer further than this (px) were drags to rotate, not selections */
const CLICK_TOLERANCE = 5;
/**
 * drei's Html labels default to a huge z-index (~16 million), which puts them above
 * modals and the app header. Keep them below both (Mantine: header 100, modal 200).
 */
const LABEL_Z: [number, number] = [50, 0];
const LocalFloorLabels = createContext(false);
const TowerOutwardX = createContext(0);
const UnitHover = createContext<((id: string | null) => void) | undefined>(undefined);

export type SceneOptions = {
  mode: "blocks" | "model";
  appearance?: "daylight";
  floorFilter: string | null;
  explode: number;
  visibleStatuses: string[];
  showMarkers: boolean;
  showLabels: boolean;
  showHoverUnitNumber?: boolean;
  autoRotate: boolean;
  ghostModel: boolean;
  showStatusGlazing?: boolean;
};

export type ModelMatch = {
  matched: number;
  unmatchedUnits: string[];
  /** True when unmatched units are drawn using their floor layouts. */
  zones: boolean;
  /** The model supplies its own floors and unit geometry. */
  authoredLayout?: boolean;
  modelFloors?: { id: string; name: string; buildingId?: string; buildingName: string }[];
  /** Floor band detected from object names, used when the building has no saved overlay */
  autoOverlay: Overlay;
};

type Props = {
  fitMargin?: number;
  residenceDusk?: boolean;
  data: SceneData;
  options: SceneOptions;
  selectedId: string | null;
  highlightIds: Set<string> | null;
  onSelect: (id: string | null) => void;
  onUnitHover?: (id: string | null) => void;
  onModelMatch?: (m: ModelMatch) => void;
  paused?: boolean;
  resetKey: number;
};

const WEBGL_OPTIONS = { alpha: true, antialias: true, powerPreference: "high-performance" } as const;

export default function BuildingScene(props: Props) {
  const { lang } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const fallback = (
    <Center h="100%" p="md" bg="#eef3f8">
      <Stack gap="xs" align="center">
        <Text size="sm" c="apex" ta="center" role="status">
          {lang === "mm" ? "3D မြင်ကွင်းကို လောလောဆယ် ဖွင့်မရပါ။" : "The 3D preview is unavailable."}
        </Text>
        <Button size="xs" color="apex" onClick={() => setAttempt((value) => value + 1)}>
          {lang === "mm" ? "3D ပြန်ဖွင့်ရန်" : "Retry 3D preview"}
        </Button>
      </Stack>
    </Center>
  );

  return (
    <SceneBoundary key={attempt} fallback={fallback}>
      <SceneCanvas {...props} fallback={fallback} />
    </SceneBoundary>
  );
}

function SceneCanvas({ fallback, ...props }: Props & { fallback: ReactNode }) {
  const { data, options, residenceDusk } = props;
  const daylight = options.appearance === "daylight";
  const sun = useRef<THREE.DirectionalLight>(null);
  const checkedCanvas = useRef<HTMLCanvasElement | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const checkCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas || checkedCanvas.current === canvas) return;
    checkedCanvas.current = canvas;
    // Check the actual Canvas before Fiber configures it, without allocating a second context.
    if (!canvas.getContext("webgl2", WEBGL_OPTIONS)) setUnavailable(true);
  }, []);
  const onContextLost = useCallback(() => setUnavailable(true), []);

  if (unavailable) return fallback;
  const buildings = (
    <Bounds fit clip observe maxDuration={daylight ? 0.65 : 1} margin={props.fitMargin ?? (residenceDusk ? 1.11 : options.showLabels ? 1.3 : 1.15)}>
      <FitOnChange resetKey={props.resetKey} trigger={`${data.building.id}-${options.mode}`} />
      {data.building.id === "all" ? <AllBuildings {...props} /> : <BuildingContent {...props} />}
    </Bounds>
  );

  return (
    <Canvas ref={checkCanvas} events={canvasEvents} gl={WEBGL_OPTIONS} shadows={daylight}
      frameloop={props.paused ? "never" : daylight && !options.autoRotate ? "demand" : "always"}
      camera={{ position: residenceDusk ? [26, 44, 100] : daylight ? [42, 49, 100] : [60, 45, 60], fov: residenceDusk ? 27 : 45, near: 0.1, far: 10000 }}
      dpr={daylight ? [1, 1.65] : [1, 2]} style={{ touchAction: "none" }}>
      <BuildingFrame onContextLost={onContextLost} />
      {!daylight && <color attach="background" args={["#eef3f8"]} />}
      <LocalEnvironment />
      <hemisphereLight args={daylight ? ["#deefff", "#d2c5b2", 0.88] : ["#ffffff", "#b0bec5", 0.8]} />
      <directionalLight ref={sun} position={daylight ? [-42, 85, 65] : [40, 80, 50]}
        color={daylight ? "#fff4e5" : "#ffffff"} intensity={daylight ? 2.25 : 1.3}
        castShadow={daylight && !options.ghostModel} shadow-autoUpdate={false}
        shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-camera-left={-70} shadow-camera-right={70} shadow-camera-top={65} shadow-camera-bottom={-55}
        shadow-camera-near={0.2} shadow-camera-far={190} shadow-normalBias={0.08} />
      <directionalLight position={daylight ? [50, 30, -40] : [-50, 30, -40]}
        color={daylight ? "#d4e9ff" : "#ffffff"} intensity={0.35} />
      <OrbitControls makeDefault enableDamping autoRotate={options.autoRotate} autoRotateSpeed={0.8} maxPolarAngle={Math.PI / 2 - 0.02} />
      <UnitHover.Provider value={props.onUnitHover}><Suspense fallback={<LoadingProgress />}>
        {options.showLabels && data.building.id !== "all" && <LabelGutter />}
        {daylight && !residenceDusk ? (
          <DaylightGlazing>
            {buildings}
            <RefreshSunShadow sun={sun} data={data} options={options} />
          </DaylightGlazing>
        ) : buildings}
      </Suspense></UnitHover.Provider>
      {residenceDusk ? null : daylight ? (
        <>
          <DaylightSurface />
          <DaylightSurface width={110} depth={38} position={[6, -0.395, -3]} shadow />
        </>
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
          <circleGeometry args={[600, 64]} />
          <meshStandardMaterial color="#dfe7ee" />
        </mesh>
      )}
    </Canvas>
  );
}

function RefreshSunShadow({ sun, data, options }: {
  sun: RefObject<THREE.DirectionalLight | null>; data: SceneData; options: SceneOptions;
}) {
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const light = sun.current;
    if (!light) return;
    light.shadow.camera.updateProjectionMatrix();
    // The building is static between layout changes, so orbiting needs no new shadow pass.
    light.shadow.needsUpdate = true;
    invalidate();
    const frame = requestAnimationFrame(() => {
      light.shadow.needsUpdate = true;
      invalidate();
    });
    return () => cancelAnimationFrame(frame);
  }, [sun, data, options, invalidate]);
  return null;
}

function BuildingFrame({ onContextLost }: { onContextLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useLayoutEffect(() => {
    canvas.addEventListener("webglcontextlost", onContextLost);
    return () => canvas.removeEventListener("webglcontextlost", onContextLost);
  }, [canvas, onContextLost]);

  // The drawing context can fail before the browser dispatches its context-loss event.
  useFrame(({ gl, scene, camera }) => {
    const context = gl.getContext();
    if (context.isContextLost()) {
      onContextLost();
      return;
    }
    try {
      gl.render(scene, camera);
    } catch (error) {
      if (!context.isContextLost()) throw error;
      onContextLost();
    }
  }, 1);
  return null;
}

/**
 * Image-based lighting generated in code (no HDR download, works offline).
 * Without it, imported models with metallic materials render almost black.
 */
function LocalEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    let env: THREE.WebGLRenderTarget;
    try {
      env = pmrem.fromScene(room, 0.04);
    } catch (error) {
      if (!gl.getContext().isContextLost()) throw error;
      return;
    } finally {
      room.dispose();
      pmrem.dispose();
    }
    scene.environment = env.texture;
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

function subscribeToProgress(update: () => void) {
  let subscribed = true;
  // Three's loading manager can notify synchronously as another model starts
  // loading during render. Deliver the progress update after that render.
  const unsubscribe = useProgress.subscribe(() => queueMicrotask(() => {
    if (subscribed) update();
  }));
  return () => {
    subscribed = false;
    unsubscribe();
  };
}

/** Large models can take a while to download, so show how far along we are. */
function LoadingProgress() {
  const { progress, loaded, total } = useSyncExternalStore(subscribeToProgress, useProgress.getState);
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
  const outwardX = useContext(TowerOutwardX);
  const paired = Boolean(otherTower || outwardX);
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

      if (paired && container) {
        const neighborX = otherTower ? (otherTower.xMin + otherTower.xMax) / 2 : middleX - outwardX;
        const neighborZ = otherTower ? (otherTower.zMin + otherTower.zMax) / 2 : middleZ;
        const y = (min[1] + max[1]) / 2;
        const screenX = _corner.set(middleX, y, middleZ).applyMatrix4(el.matrixWorld).project(camera).x;
        const neighborScreenX = _corner.set(neighborX, y, neighborZ).applyMatrix4(el.matrixWorld).project(camera).x;
        const right = screenX > neighborScreenX;
        let edge = right ? maxX : minX;
        for (let i = 0; otherTower && i < 8; i++) {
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
    [box, local, index, count, otherTower, outwardX, paired]
  );
  return (
    <Html calculatePosition={calculatePosition} zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
      <div ref={containerRef} style={{ display: "flex", width: paired ? "max-content" : undefined, alignItems: "center", transform: local ? "translate(-100%, -50%)" : "translateY(-50%)" }}>
        <div
          ref={labelRef}
          className="scene-floor-label"
          title={name}
          style={{ fontSize: 11, fontWeight: 700, color: "var(--ayer-accent)", whiteSpace: "nowrap", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", background: "rgba(255,255,255,.9)", padding: "1px 6px", borderRadius: 4, boxShadow: "0 1px 2px rgba(0,0,0,.12)" }}
        >
          {name}
        </div>
        <div ref={lineRef} className="scene-floor-line" style={{ display: local && !paired ? "none" : undefined, flex: paired ? "none" : undefined, borderTop: "1px dashed rgba(1,79,134,.55)", marginLeft: paired ? 0 : 4 }} />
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
      authoredLayout: reports.some((m) => m.authoredLayout),
      modelFloors: reports.flatMap((m) => m.modelFloors ?? []),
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
          <TowerOutwardX.Provider key={group.key} value={layout.length === 2 ? Math.sign(x) : 0}>
            <PlacedBuilding {...props} group={group} x={x} reportWidth={reportWidth} reportMatch={reportMatch} />
          </TowerOutwardX.Provider>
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
        <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ayer-accent)", background: "rgba(255,255,255,.9)", padding: "3px 8px", borderRadius: 4, whiteSpace: "nowrap" }}>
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
  const daylight = options.appearance === "daylight" && !template;
  const activeFloor = options.floorFilter ? floors.findIndex(({ floor }) => floor.id === options.floorFilter) : undefined;
  const volumes = useMemo(() => floors.map(({ floor, units, layout }, i) => ({
    floor,
    y: i * fh * (1 + options.explode),
    units: units.map((unit): InteriorVolume => {
      const l = layout.get(unit.id)!;
      return {
        unit,
        position: [x0 + (l.x + l.w / 2) * CELL, unitH / 2, z0 + (l.y + l.d / 2) * CELL],
        size: [Math.max(l.w * CELL - GAP, 0.5), unitH, Math.max(l.d * CELL - GAP, 0.5)],
      };
    }),
  })), [floors, fh, options.explode, x0, z0, unitH]);
  const seeThroughFloors = useMemo(() => options.ghostModel ? volumes
    .filter(({ floor }) => !options.floorFilter || options.floorFilter === floor.id)
    .map(({ y, units }) => units
      .map(({ unit, size, position: [x, localY, z] }): InteriorVolume => ({ unit, size, position: [x, localY + y, z] }))) : [],
  [options.ghostModel, volumes, options.floorFilter]);
  const rooms = useMemo(() => template ? [] : seeThroughFloors.flat()
    .filter(({ unit }) => options.visibleStatuses.includes(unit.status)), [template, seeThroughFloors, options.visibleStatuses]);

  return (
    <group>
      {daylight && floors.length > 0 && <DaylightFacade width={maxW * CELL} depth={maxD * CELL}
        storeyHeight={fh} storeyCount={floors.length} spacing={options.explode} activeFloor={activeFloor} />}
      {rooms.length > 0 && <DaylightInteriors rooms={rooms} wallOpacity={INTERIOR_OPACITY} />}
      {options.ghostModel && options.showStatusGlazing && (
        <DaylightStatusGlazing floors={seeThroughFloors} visibleStatuses={options.visibleStatuses} />
      )}
      {volumes.map(({ floor, units, y }, i) => {
        const dim = !!options.floorFilter && options.floorFilter !== floor.id;
        return (
          <group key={floor.id} position={[0, y, 0]}>
            {(!daylight || dim) && (
              <mesh position={[0, -0.15, 0]}>
                <boxGeometry args={[maxW * CELL + 1.2, 0.3, maxD * CELL + 1.2]} />
                <meshStandardMaterial color="#ced4da" transparent opacity={dim ? 0.04 : 0.95} depthWrite={!dim} />
              </mesh>
            )}
            {!dim && options.showLabels && (
              <FloorLabel name={floor.name} index={i} count={floors.length} box={[[x0, 0, z0], [-x0, unitH, -z0]]} />
            )}
            {units.map(({ unit: u, position, size }) => {
              const hidden = dim || !options.visibleStatuses.includes(u.status);
              return (
                <UnitBlock
                  key={u.id}
                  unit={u}
                  position={position}
                  size={size}
                  hidden={hidden}
                  selected={selectedId === u.id}
                  highlighted={!!highlightIds?.has(u.id)}
                  hovered={hoverId === u.id}
                  showHoverUnitNumber={options.showHoverUnitNumber}
                  showMarkers={options.showMarkers}
                  onHover={setHoverId}
                  onSelect={onSelect}
                  template={template}
                  daylight={daylight}
                  seeThrough={options.ghostModel}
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
  showHoverUnitNumber = true,
  showMarkers,
  onHover,
  onSelect,
  template,
  zone,
  daylight = false,
  seeThrough = false,
}: {
  unit: SceneUnit;
  position: [number, number, number];
  size: [number, number, number];
  hidden: boolean;
  selected: boolean;
  highlighted: boolean;
  hovered: boolean;
  showHoverUnitNumber?: boolean;
  showMarkers: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  template?: Template;
  /** See-through outlined box drawn over a whole-building model */
  zone?: boolean;
  daylight?: boolean;
  seeThrough?: boolean;
}) {
  const { color: statusColor } = useStatusColors();
  const notifyHover = useContext(UnitHover);
  const texture = useContext(DaylightGlazingTexture);
  const status = statusColor(unit.status);
  const lit = selected || highlighted || hovered;
  const glazing = useMemo(() => new THREE.Color("#dce8f0").lerp(new THREE.Color(status), 0.17), [status]);
  const zoneOpacity = daylight ? (lit ? 0.22 : 0) : selected ? 0.75 : lit ? 0.62 : 0.45;
  const opacity = hidden ? (zone ? 0 : 0.06) : seeThrough ? (lit ? 0.28 : 0.12) : zone ? zoneOpacity : daylight ? 1 : 0.92;
  const emissive = selected ? "#ffd43b" : lit ? daylight ? status : "#ffffff" : "#000000";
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
        onPointerOver: (event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          onHover(unit.id);
          notifyHover?.(unit.id);
          document.body.style.cursor = "pointer";
        },
        onPointerOut: () => {
          onHover(null);
          notifyHover?.(null);
          document.body.style.cursor = "auto";
        },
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
            <meshStandardMaterial color={status} emissive={emissive} emissiveIntensity={emissiveIntensity} transparent opacity={hidden ? 0.06 : 0.95} depthWrite={!hidden} />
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
        <mesh {...handlers} receiveShadow={daylight && !zone && !hidden}>
          <boxGeometry args={size} />
          <meshStandardMaterial
            color={daylight && !zone ? glazing : status}
            map={daylight && !zone ? texture : null}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
            transparent={seeThrough || zone || hidden || !daylight}
            visible={seeThrough || !zone || !daylight || (!hidden && lit)}
            opacity={opacity}
            depthWrite={!seeThrough && !hidden && !zone}
            depthTest={seeThrough || !zone || !daylight}
            roughness={daylight && !zone ? 0.28 : 0.55}
            metalness={daylight && !zone ? 0.26 : 0}
          />
          {!hidden && (seeThrough ? lit : zone ? !daylight || lit : daylight && lit) &&
            <Edges color={selected ? "#ffd43b" : "#ffffff"} depthTest={seeThrough || !zone || !daylight} />}
        </mesh>
      )}
      {!hidden && showMarkers &&
        markers.map((c, i) => (
          // Pins stand on the unit's front-left corner so they read as attached to it
          <MarkerPin key={i} color={c} position={[-size[0] / 2 + 0.3 + i * 0.34, top, size[2] / 2 - 0.3]} />
        ))}
      {!hidden && hovered && showHoverUnitNumber && (
        <UnitNumberLabel unitNumber={unit.unitNumber} position={[0, top + 0.7, 0]} />
      )}
    </group>
  );
}

function UnitNumberLabel({ unitNumber, position }: { unitNumber: string; position: [number, number, number] }) {
  return (
    <Html position={position} center zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
      <div role="tooltip" style={{ background: "var(--ayer-accent)", color: "white", padding: "4px 8px", borderRadius: 6, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
        {unitNumber}
      </div>
    </Html>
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
  const translucent = useMemo(() => {
    const materials = createTranslucentMaterials(INTERIOR_OPACITY);
    const object = template.object.clone(true);
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) mesh.material = materials.forMesh(mesh.material);
    });
    return { template: { ...template, object }, dispose: materials.dispose };
  }, [template]);
  useEffect(() => translucent.dispose, [translucent]);
  return <BlockBuilding {...props} template={props.options.ghostModel ? translucent.template : template} />;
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

/** Keep the tree line behind the whole site, even when looking down or zooming out. */
function ResidenceGroundLine({ root, radius }: { root: THREE.Group; radius: number }) {
  const canvas = useThree(state => state.gl.domElement);
  const layout = useRef<HTMLElement | null>(null);
  const point = useMemo(() => new THREE.Vector3(), []);
  const direction = useMemo(() => new THREE.Vector3(), []);
  const previous = useRef(-1);
  useLayoutEffect(() => {
    const host = canvas.closest<HTMLElement>('[data-dusk="true"]');
    layout.current = host;
    previous.current = -1;
    return () => { host?.style.removeProperty("--plaza-start"); };
  }, [canvas]);
  useFrame(({ camera, size }) => {
    if (!layout.current) return;
    // The far tangent of the bounding circle stays stable through a full orbit.
    camera.getWorldDirection(direction);
    direction.y = 0;
    root.getWorldPosition(point).addScaledVector(direction.normalize(), radius).project(camera);
    const line = Math.round(size.height * THREE.MathUtils.clamp(.49 - point.y / 2, 0, .88));
    if (previous.current !== line) {
      layout.current.style.setProperty("--plaza-start", line + "px");
      previous.current = line;
    }
  });
  return null;
}

function ModelBuilding({ data, options, selectedId, highlightIds, onSelect, onModelMatch, url, parts, showBuildingNames, residenceDusk }: Props & { url: string; parts?: SceneData[]; showBuildingNames?: boolean }) {
  // Draco decoder is served from /public/draco so compressed models also load offline
  const gltf = useGLTF(url, "/draco/");
  const { lang } = useTranslation();
  const glazing = useContext(DaylightGlazingTexture);
  const invalidate = useThree((state) => state.invalidate);
  const { color: statusColor } = useStatusColors();
  const [hoverId, setHoverId] = useState<string | null>(null);
  const hoverAnchor = useRef<THREE.Group>(null);
  const notifyHover = useContext(UnitHover);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set());
  const matchedCount = matchedIds.size;
  const sourceScenes = useMemo(() => parts ?? [data], [parts, data]);

  const byName = useMemo(() => new Map(data.units.map((u) => [normalizeName(u.unitNumber), u])), [data.units]);

  // Clone, hide floating light panels / stray leftovers, then ground and centre the model once per file
  const { root, size, autoOverlay: modelOverlay, finishes, exterior, translucent, modelTowers, modelFloorBounds, floorDividers } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const modelTowers = readModelTowers(scene);
    // The standalone model includes the basements. Keep the dashboard above grade.
    scene.remove(...scene.children.filter((child) => child.userData.belowGrade));
    if (!modelTowers.length) findStrayMeshes(scene).forEach((m) => (m.visible = false));
    const band = modelTowers.length ? null : detectFloorBand(scene);
    const box = visibleBounds(scene);
    const center = box.getCenter(new THREE.Vector3());
    scene.position.set(-center.x, -box.min.y, -center.z);
    const group = new THREE.Group();
    group.add(scene);
    group.updateMatrixWorld(true);
    const modelFloorBounds = new Map(modelTowers.flatMap((tower) => tower.floors.map((floor) => (
      [floor.node, visibleBounds(floor.node)] as const
    ))));
    const exterior = residenceDusk ? createResidenceExterior(scene) : null;
    const dividerMaterial = exterior?.edge ?? new THREE.MeshBasicMaterial({
      color: "#bcb8aa", toneMapped: false, transparent: true, opacity: 0.94, depthWrite: false,
    });
    const dividerGeometries = new Map<THREE.BufferGeometry, THREE.BufferGeometry | null>();
    for (const tower of modelTowers) {
      for (const floor of tower.floors) {
        const structure = floorDividerSlab(floor.node);
        if (!structure) continue;
        if (!dividerGeometries.has(structure.geometry)) {
          dividerGeometries.set(structure.geometry, floorDividerGeometry(structure.geometry, exterior ? .72 : undefined));
        }
        const geometry = dividerGeometries.get(structure.geometry);
        if (!geometry) continue;
        const divider = new THREE.Mesh(geometry, dividerMaterial);
        divider.userData.floorDivider = true;
        // Keep the floor edge legible after the translucent room surfaces draw.
        divider.renderOrder = 2;
        divider.raycast = () => {};
        structure.add(divider);
      }
    }
    return {
      root: group,
      exterior,
      size: box.getSize(new THREE.Vector3()),
      autoOverlay: { ...DEFAULT_OVERLAY, ...band },
      finishes: glazing ? applyDaylightFinishes(scene, glazing) : null,
      modelTowers,
      modelFloorBounds,
      floorDividers: { material: dividerMaterial, geometries: dividerGeometries },
      translucent: {
        shell: createTranslucentMaterials(modelTowers.length ? 0.60 : 0.32),
        glass: createTranslucentMaterials(0.18),
        room: modelTowers.length
          ? createTranslucentMaterials(0.76, 0.9)
          : createTranslucentMaterials(INTERIOR_OPACITY),
      },
    };
  }, [gltf, glazing, residenceDusk]);
  useEffect(() => {
    return () => {
      finishes?.dispose();
      exterior?.dispose();
      translucent.shell.dispose();
      translucent.glass.dispose();
      translucent.room.dispose();
      floorDividers.material.dispose();
      for (const geometry of floorDividers.geometries.values()) geometry?.dispose();
    };
  }, [finishes, exterior, translucent, floorDividers]);

  const authoredLayout = modelTowers.length > 0;
  const towerCount = parts ? sourceScenes.length : data.siteTower?.count ?? 1;
  const towerIndex = data.siteTower?.index ?? 0;
  const towerRegions = useMemo(() => authoredLayout ? [] : detectTowerFootprints(root, towerCount, modelOverlay), [authoredLayout, root, towerCount, modelOverlay]);
  const autoOverlay = useMemo(() => parts ? modelOverlay : autoTowerOverlay(modelOverlay, towerIndex, towerCount, towerRegions), [parts, modelOverlay, towerIndex, towerCount, towerRegions]);
  const scenes = useMemo(() => authoredLayout ? sourceScenes : assignTowerFootprints(sourceScenes, autoOverlay, towerRegions), [authoredLayout, sourceScenes, autoOverlay, towerRegions]);
  // Each building owns its own footprint, even when two towers share one GLB.
  const zoneScenes = authoredLayout ? [] : scenes.filter((scene) => scene.units.some((u) => u.floorId && !matchedIds.has(u.id)));
  const showStatusGlazing = !authoredLayout && options.ghostModel && options.showStatusGlazing;
  const zones = zoneScenes.length > 0;
  const scale = authoredLayout
    ? Math.max(...scenes.map((scene) => scene.building.modelScale || 1), 0.000001)
    : modelScaleForScenes(scenes, size.y, autoOverlay);
  const modeledTowers = useMemo(() => matchModelTowers(modelTowers, sourceScenes).map((tower) => ({
    ...tower,
    // Bounds are stored in model coordinates so parent positioning never gets applied twice.
    floors: tower.floors.map((floor) => {
      const bounds = modelFloorBounds.get(floor.node)!.clone();
      bounds.min.multiplyScalar(scale);
      bounds.max.multiplyScalar(scale);
      return { ...floor, bounds };
    }),
  })), [modelTowers, sourceScenes, modelFloorBounds, scale]);
  const labeledTowers = useMemo(() => {
    const owned = modeledTowers.filter((tower) => tower.scene);
    return !parts && owned.length ? owned : modeledTowers;
  }, [modeledTowers, parts]);
  const daylight = options.appearance === "daylight";
  const furnished = finishes?.transparentFacades ?? false;

  // Tag meshes with the unit they belong to (the mesh or any ancestor named like a unit number)
  useEffect(() => {
    const found = new Set<string>();
    const modeledUnits = new Map(modeledTowers.flatMap((tower) => tower.floors.flatMap((floor) => floor.units.map((node) => (
      [node, { unit: floor.matches.get(node), floorId: floor.filterId }] as const
    )))));
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      let node: THREE.Object3D | null = mesh;
      let unit: SceneUnit | undefined;
      let modelFloorId: string | undefined;
      while (node && !unit && !modelFloorId) {
        if (authoredLayout) {
          const modeled = modeledUnits.get(node);
          unit = modeled?.unit;
          modelFloorId = modeled?.floorId;
        } else {
          unit = node.name ? byName.get(normalizeName(node.name)) : undefined;
        }
        node = node.parent;
      }
      if (!mesh.userData.originalMaterial) mesh.userData.originalMaterial = mesh.material;
      mesh.userData.unitId = unit?.id ?? null;
      mesh.userData.modelFloorId = modelFloorId;
      if (unit && mesh.visible) found.add(unit.id);
    });
    setMatchedIds(found);
    onModelMatch?.({
      matched: found.size,
      unmatchedUnits: data.units.filter((u) => !found.has(u.id)).map((u) => u.unitNumber),
      zones: !authoredLayout && scenes.some((scene) => scene.units.some((u) => u.floorId && !found.has(u.id))),
      authoredLayout,
      modelFloors: labeledTowers.flatMap((tower) => tower.floors.map(({ level, filterId, record }) => ({
        id: filterId,
        name: record?.name ?? (lang === "mm" ? `${level} ထပ်` : `Floor ${level}`),
        buildingId: tower.scene?.building.id,
        buildingName: tower.scene?.building.name ?? `Tower ${tower.key}`,
      }))),
      autoOverlay,
    });
  }, [root, byName, data.units, onModelMatch, autoOverlay, scenes, authoredLayout, modeledTowers, labeledTowers, lang]);

  // Apply status colours / highlight / filters
  useEffect(() => {
    const units = new Map(data.units.map((u) => [u.id, u]));
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.userData.floorDivider) {
        mesh.visible = !!exterior || options.ghostModel;
        return;
      }
      const unit = mesh.userData.unitId ? units.get(mesh.userData.unitId) : undefined;
      const original = mesh.userData.originalMaterial as THREE.Material | THREE.Material[];
      const modelFloorId = mesh.userData.modelFloorId as string | undefined;
      const outsideFilter = !!options.floorFilter && options.floorFilter !== (modelFloorId ?? unit?.floorId);
      if (!unit) {
        // Furnished towers can clear the glazing while retaining their structural frame.
        const materials = Array.isArray(original) ? original : [original];
        const clearGlass = materials.some((material) => furnished && material.name === "Architectural_Glass"
          || authoredLayout && material.transparent);
        if (authoredLayout && modelFloorId && outsideFilter) {
          mesh.material = translucent.glass.forMesh(original);
        } else if (exterior || (authoredLayout && modelFloorId)) {
          mesh.material = original;
        } else if (options.ghostModel && (authoredLayout || matchedCount > 0 || zones) && (!furnished || clearGlass)) {
          mesh.material = (clearGlass ? translucent.glass : translucent.shell).forMesh(original);
        } else {
          mesh.material = original;
        }
        return;
      }
      const hidden = outsideFilter || !options.visibleStatuses.includes(unit.status);
      const selected = selectedId === unit.id;
      const lit = selected || highlightIds?.has(unit.id) || hoverId === unit.id;
      mesh.userData.hidden = hidden;
      if (exterior && mesh.userData.residenceGlass && !hidden) {
        mesh.material = exterior.windows(options.ghostModel || lit ? statusColor(unit.status) : null, selected ? 2 : lit ? 1 : 0);
        return;
      }
      if ((daylight || authoredLayout) && !hidden && !lit) {
        mesh.material = options.ghostModel ? translucent.room.forMesh(original, statusColor(unit.status)) : original;
        return;
      }
      if (!mesh.userData.statusMaterial) mesh.userData.statusMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55, transparent: true });
      const m = mesh.userData.statusMaterial as THREE.MeshStandardMaterial;
      m.color.set(statusColor(unit.status));
      m.emissive.set(selected ? "#ffd43b" : lit ? "#ffffff" : "#000000");
      m.emissiveIntensity = selected ? 0.65 : lit ? 0.35 : 0;
      m.opacity = hidden ? 0.06 : options.ghostModel ? INTERIOR_OPACITY : 0.95;
      m.depthWrite = !hidden && !options.ghostModel;
      mesh.material = m;
    });
    invalidate();
  }, [root, data.units, options.floorFilter, options.visibleStatuses, options.ghostModel, authoredLayout, matchedCount, zones, selectedId, highlightIds, hoverId, statusColor, daylight, furnished, translucent, exterior, invalidate]);

  const unitAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const id = e.object.userData.unitId as string | null;
    return id && e.object.visible && !e.object.userData.hidden ? id : null;
  };
  const hoveredUnit = options.showHoverUnitNumber !== false && data.units.find((unit) => unit.id === hoverId
    && (!options.floorFilter || options.floorFilter === unit.floorId || authoredLayout && modeledTowers.some((tower) =>
      tower.floors.some((floor) => floor.filterId === options.floorFilter && [...floor.matches.values()].some((match) => match.id === unit.id))))
    && options.visibleStatuses.includes(unit.status));

  return (
    <group>
      <primitive
        key="model"
        object={root}
        scale={scale}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          const id = unitAt(e);
          if (id) {
            e.stopPropagation();
            const anchor = hoverAnchor.current;
            if (anchor?.parent) anchor.parent.worldToLocal(anchor.position.copy(e.point));
          }
          if (id !== hoverId) notifyHover?.(id);
          setHoverId(id);
          document.body.style.cursor = id ? "pointer" : "auto";
        }}
        onPointerOut={() => {
          if (hoverId) notifyHover?.(null);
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
      {exterior && <ResidenceGroundLine root={root} radius={Math.hypot(size.x, size.z) * scale / 2} />}
      {finishes && finishes.balconies.length > 0 && <DaylightBalconies towers={finishes.balconies} scale={scale} />}
      {finishes?.pools.map((bounds, i) => <DaylightPool key={i} bounds={bounds} scale={scale} />)}
      {(showStatusGlazing ? scenes : zoneScenes).map((scene) => {
        const other = scenes.length === 2 ? scenes.find((tower) => tower !== scene) : undefined;
        return (
          <UnitZones key={scene.building.id} data={scene} options={options} size={size} scale={scale}
            furnished={furnished}
            matchedIds={matchedIds}
            showFloorLabels={zoneScenes.includes(scene)}
            overlay={scene.building.modelOverlay ?? autoOverlay}
            otherTower={other && zoneFootprint(other.building.modelOverlay ?? autoOverlay, size.x * scale, size.z * scale)}
            selectedId={selectedId} highlightIds={highlightIds} onSelect={onSelect} />
        );
      })}
      {options.showLabels && labeledTowers.map((tower) => {
        const other = modeledTowers.length === 2 ? modeledTowers.find((candidate) => candidate !== tower) : undefined;
        return tower.floors.map(({ level, record, bounds, filterId }, index) => {
          if (options.floorFilter && options.floorFilter !== filterId) return null;
          const neighbor = (other?.floors.find((floor) => floor.level === level) ?? other?.floors[0])?.bounds;
          return <FloorLabel key={`${tower.key}-${level}`}
            name={record?.name ?? (lang === "mm" ? `${level} ထပ်` : `Floor ${level}`)}
            index={options.floorFilter ? 0 : index} count={options.floorFilter ? 1 : tower.floors.length}
            box={[bounds.min.toArray(), bounds.max.toArray()]}
            otherTower={neighbor && { xMin: neighbor.min.x, xMax: neighbor.max.x, zMin: neighbor.min.z, zMax: neighbor.max.z }}
          />;
        });
      })}
      {showBuildingNames && authoredLayout && modeledTowers.map((tower) => {
        const center = tower.floors[0].bounds.getCenter(new THREE.Vector3());
        return <Html key={tower.key} position={[center.x, -2, center.z]} center zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ayer-accent)", background: "rgba(255,255,255,.9)", padding: "3px 8px", borderRadius: 4, whiteSpace: "nowrap" }}>
            {tower.scene?.building.name ?? `Tower ${tower.key}`}
          </div>
        </Html>;
      })}
      {showBuildingNames && !authoredLayout && scenes.map((scene) => {
        const overlay = scene.building.modelOverlay ?? autoOverlay;
        return (
          <Html key={scene.building.id} position={[(overlay.left - overlay.right) * size.x * scale / 2, -2, (overlay.back - overlay.front) * size.z * scale / 2]} center zIndexRange={LABEL_Z} style={{ pointerEvents: "none" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ayer-accent)", background: "rgba(255,255,255,.9)", padding: "3px 8px", borderRadius: 4, whiteSpace: "nowrap" }}>{scene.building.name}</div>
          </Html>
        );
      })}
      <group ref={hoverAnchor}>
        {hoveredUnit && <UnitNumberLabel unitNumber={hoveredUnit.unitNumber} position={[0, 0.7, 0]} />}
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
  furnished,
  matchedIds,
  showFloorLabels,
  selectedId,
  highlightIds,
  onSelect,
}: Pick<Props, "data" | "options" | "selectedId" | "highlightIds" | "onSelect"> & {
  size: THREE.Vector3; scale: number; overlay: Overlay; otherTower?: ZoneFootprint; furnished: boolean; matchedIds: Set<string>; showFloorLabels: boolean;
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const { layoutCols: cols, layoutRows: rows } = data.building;
  const fh = zoneStoreyHeight(size.y, scale, overlay, data.floors.length);
  const { xMin, xMax, zMin, zMax } = zoneFootprint(overlay, size.x * scale, size.z * scale);
  const base = overlay.bottom * size.y * scale;

  const floors = useMemo(
    () =>
      data.floors.map((floor, i) => {
        const units = data.units.filter((u) => u.floorId === floor.id);
        const layout = resolveFloorLayout(units, cols, rows);
        // Auto-placed units can spill past the last row; squeeze them into the footprint too
        const usedRows = Math.max(rows, ...Array.from(layout.values()).map((l) => l.y + l.d));
        const y = base + i * fh;
        const volumes = units.map((unit): InteriorVolume => {
          const r = gridToFootprint(layout.get(unit.id)!, cols, usedRows, overlay.rotation);
          const x0 = xMin + r.x0 * (xMax - xMin);
          const x1 = xMin + r.x1 * (xMax - xMin);
          const z0 = zMin + r.z0 * (zMax - zMin);
          const z1 = zMin + r.z1 * (zMax - zMin);
          const h = fh * 0.86;
          return {
            unit,
            position: [(x0 + x1) / 2, y + fh * 0.07 + h / 2, (z0 + z1) / 2],
            size: [Math.max(x1 - x0 - 0.15, 0.3), h, Math.max(z1 - z0 - 0.15, 0.3)],
          };
        });
        return { floor, y, volumes };
      }),
    [data, cols, rows, base, fh, overlay.rotation, xMin, xMax, zMin, zMax]
  );
  const visibleFloors = useMemo(() => floors.filter(({ floor }) => !options.floorFilter || options.floorFilter === floor.id)
    .map(({ volumes }) => volumes), [floors, options.floorFilter]);
  const rooms = useMemo(
    () => furnished || options.ghostModel ? visibleFloors.flat()
      .filter(({ unit }) => !matchedIds.has(unit.id) && options.visibleStatuses.includes(unit.status)) : [],
    [visibleFloors, furnished, matchedIds, options.ghostModel, options.visibleStatuses],
  );

  return (
    <group>
      {rooms.length > 0 && <DaylightInteriors rooms={rooms} wallOpacity={options.ghostModel ? INTERIOR_OPACITY : 1} />}
      {options.ghostModel && options.showStatusGlazing && (
        <DaylightStatusGlazing floors={visibleFloors} visibleStatuses={options.visibleStatuses} />
      )}
      {floors.map(({ floor, y, volumes }, i) => {
        const dim = !!options.floorFilter && options.floorFilter !== floor.id;
        return (
          <group key={floor.id}>
            {!dim && showFloorLabels && options.showLabels && (
              <FloorLabel name={floor.name} index={i} count={floors.length} otherTower={otherTower} box={[[xMin, y, zMin], [xMax, y + fh, zMax]]} />
            )}
            {volumes.filter(({ unit }) => !matchedIds.has(unit.id)).map(({ unit: u, position, size }) => (
              <UnitBlock
                key={u.id}
                zone
                daylight={options.appearance === "daylight" && (furnished || !options.ghostModel)}
                seeThrough={options.ghostModel}
                unit={u}
                position={position}
                size={size}
                hidden={dim || !options.visibleStatuses.includes(u.status)}
                selected={selectedId === u.id}
                highlighted={!!highlightIds?.has(u.id)}
                hovered={hoverId === u.id}
                showHoverUnitNumber={options.showHoverUnitNumber}
                showMarkers={options.showMarkers}
                onHover={setHoverId}
                onSelect={onSelect}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}
