"use client";

import { Component, Suspense, useMemo, useState, type ReactNode } from "react";
import { Box, Text } from "@mantine/core";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Bounds, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { findStrayMeshes } from "./template";
import type { SceneUnit } from "./types";
import { createInteriorPlan, type InteriorPlan } from "./unit-interior-plan";

type Props = {
  unit: Pick<SceneUnit, "type" | "bedrooms" | "bathrooms" | "isOffice" | "layout">;
  modelUrl?: string | null;
  onInspect?: () => void;
  lang: "en" | "mm";
};

const copy = {
  en: {
    illustration: "Illustrative room layout",
    template: "Uploaded apartment model",
    controls: "Drag to rotate · Scroll or pinch to zoom",
    loading: "Loading model…",
    drawing: "Illustrative floor plan",
  },
  mm: {
    illustration: "အခန်းဖွဲ့စည်းပုံ နမူနာ",
    template: "တင်ထားသည့် အခန်း 3D မော်ဒယ်",
    controls: "ဆွဲပြီး လှည့်ကြည့်ပါ။ အကျယ်ချဲ့ရန် မောက်စ်ဘီး သို့မဟုတ် လက်နှစ်ချောင်းသုံးပါ။",
    loading: "မော်ဒယ် ဖွင့်နေသည်…",
    drawing: "အခန်းကြမ်းခင်းပုံ နမူနာ",
  },
};

class PreviewBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError?: () => void }, { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError?.(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function ApartmentModel({ url }: { url: string }) {
  const { scene } = useGLTF(url, "/draco/");
  const model = useMemo(() => {
    // The building overview shares the loader cache. Center a copy and retain its original materials.
    const object = scene.clone(true);
    for (const stray of findStrayMeshes(object)) stray.removeFromParent();
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(extent) || extent <= 0) throw new Error("Apartment model has empty bounds");
    return { object, center: box.getCenter(new THREE.Vector3()), scale: 10 / extent };
  }, [scene]);
  return (
    <group scale={model.scale} dispose={null}>
      <group position={[-model.center.x, -model.center.y, -model.center.z]}>
        <primitive object={model.object} />
      </group>
    </group>
  );
}

function FurnishedInterior({ plan }: { plan: InteriorPlan }) {
  return plan.parts.map(({ position, size, color, shape }, i) => (
    <mesh key={i} position={position} scale={size} castShadow={position[1] > 0.06 && shape !== "glass"} receiveShadow>
      {shape === "shade" || shape === "cylinder"
        ? <cylinderGeometry args={[shape === "shade" ? 0.32 : 0.5, 0.5, 1, 16]} />
        : <boxGeometry />}
      <meshStandardMaterial color={color} roughness={shape === "glass" ? 0.22 : 0.85}
        transparent={shape === "glass"} opacity={shape === "glass" ? 0.7 : 1} />
    </mesh>
  ));
}

function FloorPlan({ plan, label, onInspect }: { plan: InteriorPlan; label: string; onInspect?: () => void }) {
  const { width, depth } = plan;
  // Draw the upper surfaces last, so the same furnishings are legible from above.
  const parts = [...plan.parts].sort((a, b) => (a.position[1] + a.size[1] / 2) - (b.position[1] + b.size[1] / 2));
  return (
    <>
      <svg role="img" aria-label={label} onClick={onInspect} width="100%" height="100%" style={{ flex: 1, minHeight: 0 }}
        viewBox={[-width / 2 - 0.6, -depth / 2 - 0.6, width + 1.2, depth + 1.2].join(" ")}>
        {parts.map(({ position: [x, , z], size: [w, , d], color, shape }, i) => shape === "shade" || shape === "cylinder"
          ? <ellipse key={i} cx={x} cy={z} rx={w / 2} ry={d / 2} fill={color} stroke="#685e52" strokeWidth={0.018} />
          : <rect key={i} x={x - w / 2} y={z - d / 2} width={w} height={d} fill={color} stroke="#685e52" strokeWidth={0.018} />)}
      </svg>
      <Text size="xs" ta="center" fw={600} p="xs">{label}</Text>
    </>
  );
}

export default function UnitInteriorPreview({ unit, modelUrl, lang, onInspect }: Props) {
  const t = copy[lang];
  const plan = useMemo(() => createInteriorPlan(unit), [unit]);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const activeModel = modelUrl && modelUrl !== failedUrl ? modelUrl : null;
  const floorPlan = <FloorPlan plan={plan} label={t.drawing} onInspect={onInspect} />;
  function inspectHit(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    if (event.delta <= 5) onInspect?.();
  }
  const sample = <Bounds fit clip observe margin={1.42}><FurnishedInterior plan={plan} /></Bounds>;
  return (
    <Box h="100%" w="100%" style={{ display: "flex", flexDirection: "column", background: "#f3f1eb", color: "#374948" }}>
      <PreviewBoundary fallback={floorPlan}>
        <Box style={{ flex: 1, minHeight: 0 }}>
          <Canvas shadows={!activeModel} camera={{ position: [8, 13, 15], fov: 36 }} dpr={[1, 1.75]} frameloop="demand" style={{ touchAction: "none" }}>
            <hemisphereLight args={["#fffaf0", "#a49c8f", activeModel ? 1.8 : 1.25]} />
            <directionalLight position={[-5, 8, 5]} intensity={2.2} castShadow={!activeModel}
              shadow-mapSize-width={1024} shadow-mapSize-height={1024}
              shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9}
              shadow-camera-near={0.1} shadow-camera-far={30} shadow-bias={-0.00025} shadow-normalBias={0.018} />
            <OrbitControls makeDefault enableDamping enablePan={false} minDistance={1.5} maxPolarAngle={Math.PI * 0.49} />
            <group onClick={onInspect ? inspectHit : undefined}>
              {activeModel ? (
                <PreviewBoundary key={activeModel} fallback={sample} onError={() => setFailedUrl(activeModel)}>
                  <Suspense fallback={<Html center><span role="status" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{t.loading}</span></Html>}>
                    <Bounds fit clip observe margin={1.42}><ApartmentModel url={activeModel} /></Bounds>
                  </Suspense>
                </PreviewBoundary>
              ) : sample}
            </group>
          </Canvas>
        </Box>
        <Box px="sm" pb="xs" ta="center" style={{ flexShrink: 0 }}>
          <Text size="xs" fw={600}>{activeModel ? t.template : t.illustration}</Text>
          <Text size="xs">{t.controls}</Text>
        </Box>
      </PreviewBoundary>
    </Box>
  );
}
