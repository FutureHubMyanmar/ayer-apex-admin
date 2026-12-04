"use client";

import { Suspense, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Group, Vector3 } from "three";
import type { OrbitControls as OrbitControlsInstance } from "three-stdlib";
import { canvasEvents } from "./canvas-events";
import { applyDaylightFinishes, DaylightBalconies, DaylightGlazing, DaylightGlazingTexture, DaylightPool } from "./daylight-facade";
import { findStrayMeshes, visibleBounds } from "./template";

export type BuildingViewCommand = { action: "left" | "right" | "reset" | "zoomIn" | "zoomOut" };

const startingPosition: [number, number, number] = [7, 4.5, 9];
const fieldOfView = 38;
const modelRadius = 3.5;
const up = new Vector3(0, 1, 0);

function BuildingModel({ modelUrl }: { modelUrl: string }) {
  const { scene } = useGLTF(modelUrl, "/draco/");
  const glazing = useContext(DaylightGlazingTexture);
  const { model, scale, finishes } = useMemo(() => {
    const copy = scene.clone(true);
    findStrayMeshes(copy).forEach((mesh) => { mesh.visible = false; });
    const bounds = visibleBounds(copy);
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    const group = new Group();
    copy.position.sub(center);
    group.add(copy);
    group.updateMatrixWorld(true);
    return {
      model: group,
      scale: modelRadius / Math.max(size.length() / 2, 0.001),
      finishes: glazing ? applyDaylightFinishes(copy, glazing) : null,
    };
  }, [scene, glazing]);

  useEffect(() => () => finishes?.dispose(), [finishes]);

  return (
    <group scale={scale}>
      <primitive object={model} dispose={null} />
      {finishes && <DaylightBalconies towers={finishes.balconies} scale={1} />}
      {finishes?.pools.map((bounds, index) => <DaylightPool key={index} bounds={bounds} scale={1} />)}
    </group>
  );
}

function ViewControls({ command }: { command: BuildingViewCommand | null }) {
  const orbit = useThree((state) => state.controls) as OrbitControlsInstance | null;
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const handled = useRef<BuildingViewCommand | null>(null);
  const fittedDistance = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!orbit || !width || !height) return;
    // Start closer on wide screens while keeping smaller screens fully fitted.
    const halfFov = Math.atan(Math.tan(fieldOfView * Math.PI / 360) * Math.min(1, width / height));
    const extraHeight = Number.parseFloat(getComputedStyle(canvas).getPropertyValue("--model-extra-height")) || 0;
    const sizeAdjustment = height / Math.max(height - extraHeight, 1);
    const distance = modelRadius * 1.08 / Math.sin(halfFov) * (width >= 1120 ? 0.8 : 1) * sizeAdjustment;
    const currentDistance = camera.position.distanceTo(orbit.target);
    const zoomRatio = fittedDistance.current ? currentDistance / fittedDistance.current : 1;
    fittedDistance.current = distance;
    orbit.minDistance = distance * 0.22;
    orbit.maxDistance = distance * 1.8;
    camera.position.sub(orbit.target).setLength(Math.max(orbit.minDistance, Math.min(orbit.maxDistance, distance * zoomRatio))).add(orbit.target);
    orbit.update();
    invalidate();
  }, [camera, canvas, height, invalidate, orbit, width]);

  useEffect(() => {
    if (!command || !orbit || handled.current === command) return;
    handled.current = command;
    if (command.action === "reset") {
      const distance = fittedDistance.current ?? camera.position.distanceTo(orbit.target);
      camera.position.set(...startingPosition).setLength(distance).add(orbit.target);
    } else if (command.action === "zoomIn" || command.action === "zoomOut") {
      const factor = command.action === "zoomIn" ? 0.8 : 1.25;
      const distance = camera.position.distanceTo(orbit.target) * factor;
      camera.position.sub(orbit.target).setLength(Math.max(orbit.minDistance, Math.min(orbit.maxDistance, distance))).add(orbit.target);
    } else {
      camera.position.sub(orbit.target).applyAxisAngle(up, command.action === "left" ? -Math.PI / 6 : Math.PI / 6).add(orbit.target);
    }
    orbit.update();
    invalidate();
  }, [camera, command, invalidate, orbit]);

  return null;
}

function AutoRotate() {
  const orbit = useThree((state) => state.controls) as OrbitControlsInstance | null;
  const element = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const setFrameloop = useThree((state) => state.setFrameloop);

  useEffect(() => {
    if (!orbit) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    const syncRotation = () => {
      orbit.autoRotate = inView && !document.hidden && !motion.matches;
      setFrameloop(orbit.autoRotate ? "always" : "demand");
      if (orbit.autoRotate) invalidate();
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncRotation();
    });
    observer.observe(element);
    motion.addEventListener("change", syncRotation);
    document.addEventListener("visibilitychange", syncRotation);
    return () => {
      orbit.autoRotate = false;
      setFrameloop("demand");
      observer.disconnect();
      motion.removeEventListener("change", syncRotation);
      document.removeEventListener("visibilitychange", syncRotation);
    };
  }, [element, invalidate, orbit, setFrameloop]);

  return null;
}

function ContextLoss({ onLoss }: { onLoss: () => void }) {
  const element = useThree((state) => state.gl.domElement);
  useEffect(() => {
    // Keep ordinary mouse-wheel scrolling available while the large viewer is on the page.
    const allowPageScroll = (event: WheelEvent) => event.stopImmediatePropagation();
    element.addEventListener("wheel", allowPageScroll, { capture: true });
    element.addEventListener("webglcontextlost", onLoss);
    return () => {
      element.removeEventListener("wheel", allowPageScroll, { capture: true });
      element.removeEventListener("webglcontextlost", onLoss);
    };
  }, [element, onLoss]);
  return null;
}

export default function PublicBuildingView({ command, label, loading, fallback, modelUrl }: {
  command: BuildingViewCommand | null;
  label: string;
  loading: ReactNode;
  fallback: ReactNode;
  modelUrl: string;
}) {
  const [lost, setLost] = useState(false);
  if (lost) return fallback;

  return (
    <Canvas
      aria-label={label}
      events={canvasEvents}
      fallback={fallback}
      camera={{ position: startingPosition, fov: fieldOfView }}
      dpr={[1, 1.65]}
      frameloop="demand"
    >
      <ContextLoss onLoss={() => setLost(true)} />
      <hemisphereLight args={["#e1efff", "#d3c7b0", 1.5]} />
      <directionalLight position={[4, 8, 5]} intensity={2.2} />
      <directionalLight position={[-5, 3, -3]} intensity={0.8} color="#c9e4ff" />
      <OrbitControls makeDefault enablePan={false} enableZoom autoRotateSpeed={0.45} maxPolarAngle={Math.PI / 2} />
      <AutoRotate />
      <Suspense fallback={<Html center>{loading}</Html>}>
        <DaylightGlazing>
          <BuildingModel modelUrl={modelUrl} />
          <ViewControls command={command} />
        </DaylightGlazing>
      </Suspense>
    </Canvas>
  );
}
