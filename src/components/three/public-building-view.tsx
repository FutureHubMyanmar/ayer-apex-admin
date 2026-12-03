"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Group, Vector3 } from "three";
import type { OrbitControls as OrbitControlsInstance } from "three-stdlib";
import { canvasEvents } from "./canvas-events";
import { visibleBounds } from "./template";

export type BuildingViewCommand = { action: "left" | "right" | "reset" };

const modelUrl = "/condo/low-rise-modern-condo-2.glb";
const startingPosition: [number, number, number] = [7, 4.5, 9];
const fieldOfView = 38;
const modelRadius = 3.5;
const up = new Vector3(0, 1, 0);

function BuildingModel() {
  const { scene } = useGLTF(modelUrl, "/draco/");
  const model = useMemo(() => {
    const copy = scene.clone(true);
    const bounds = visibleBounds(copy);
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    const group = new Group();
    copy.position.sub(center);
    group.add(copy);
    group.scale.setScalar(modelRadius / Math.max(size.length() / 2, 0.001));
    return group;
  }, [scene]);

  return <primitive object={model} dispose={null} />;
}

function ViewControls({ command }: { command: BuildingViewCommand | null }) {
  const orbit = useThree((state) => state.controls) as OrbitControlsInstance | null;
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const handled = useRef<BuildingViewCommand | null>(null);

  useLayoutEffect(() => {
    if (!orbit || !width || !height) return;
    // Fit the whole bounding sphere so the model stays in frame as it turns.
    const halfFov = Math.atan(Math.tan(fieldOfView * Math.PI / 360) * Math.min(1, width / height));
    const distance = modelRadius * 1.08 / Math.sin(halfFov);
    camera.position.sub(orbit.target).setLength(distance).add(orbit.target);
    orbit.update();
    invalidate();
  }, [camera, height, invalidate, orbit, width]);

  useEffect(() => {
    if (!command || !orbit || handled.current === command) return;
    handled.current = command;
    if (command.action === "reset") {
      const distance = camera.position.distanceTo(orbit.target);
      camera.position.set(...startingPosition).setLength(distance).add(orbit.target);
    } else {
      camera.position.sub(orbit.target).applyAxisAngle(up, command.action === "left" ? -Math.PI / 6 : Math.PI / 6).add(orbit.target);
    }
    orbit.update();
    invalidate();
  }, [camera, command, invalidate, orbit]);

  return null;
}

function ContextLoss({ onLoss }: { onLoss: () => void }) {
  const element = useThree((state) => state.gl.domElement);
  useEffect(() => {
    element.addEventListener("webglcontextlost", onLoss);
    return () => element.removeEventListener("webglcontextlost", onLoss);
  }, [element, onLoss]);
  return null;
}

export default function PublicBuildingView({ command, label, loading, fallback }: {
  command: BuildingViewCommand | null;
  label: string;
  loading: ReactNode;
  fallback: ReactNode;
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
      <OrbitControls makeDefault enablePan={false} enableZoom={false} maxPolarAngle={Math.PI / 2} />
      <Suspense fallback={<Html center>{loading}</Html>}>
        <BuildingModel />
        <ViewControls command={command} />
      </Suspense>
    </Canvas>
  );
}
