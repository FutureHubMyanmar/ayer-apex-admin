"use client";

import { Component, Suspense, useMemo, useState, type ReactNode } from "react";
import { Box, Text } from "@mantine/core";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { canvasEvents } from "./canvas-events";
import { Bounds, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { findStrayMeshes } from "./template";
import type { InteriorPlan } from "./unit-interior-plan";
import styles from "./unit-inspection.module.css";

import { UnitFloorPlan } from "./unit-floor-plan";

type Props = {
  plan: InteriorPlan;
  modelUrl?: string | null;
  view: "2d" | "3d";
  selectedRoom: string;
  onSelectRoom: (id: string) => void;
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

export default function UnitInteriorPreview({ plan, modelUrl, lang, view, selectedRoom, onSelectRoom }: Props) {
  const t = copy[lang];
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const activeModel = modelUrl && modelUrl !== failedUrl ? modelUrl : null;
  const floorPlan = <>
    <UnitFloorPlan plan={plan} label={t.drawing} selectedRoom={selectedRoom} onSelectRoom={onSelectRoom} />
    <Text size="xs" ta="center" fw={600} p="xs">{t.drawing}</Text>
  </>;
  const sample = <Bounds fit clip observe margin={1.16}>
    <FurnishedInterior plan={plan} />
    {plan.rooms.map(({ id, bounds }) => {
      const selected = id === selectedRoom;
      const halfW = bounds.width * 0.47;
      const halfD = bounds.depth * 0.47;
      const stroke = 0.055;
      const edges = [
        [0, -halfD, halfW * 2 + stroke, stroke],
        [0, halfD, halfW * 2 + stroke, stroke],
        [-halfW, 0, stroke, halfD * 2],
        [halfW, 0, stroke, halfD * 2],
      ];
      return (
        <mesh key={id} position={[
          bounds.x + bounds.width / 2 - plan.width / 2, 1.76,
          bounds.z + bounds.depth / 2 - plan.depth / 2,
        ]} rotation={[-Math.PI / 2, 0, 0]} onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          if (event.delta <= 5) onSelectRoom(id);
        }}>
          <planeGeometry args={[halfW * 2, halfD * 2]} />
          <meshBasicMaterial color="#014f86" transparent opacity={selected ? 0.16 : 0} depthWrite={false} />
          {selected && edges.map(([x, y, w, h], i) => (
            <mesh key={i} position={[x, y, 0.01]} raycast={() => null}>
              <planeGeometry args={[w, h]} />
              <meshBasicMaterial color="#014f86" toneMapped={false} />
            </mesh>
          ))}
        </mesh>
      );
    })}
  </Bounds>;
  return (
    <Box h="100%" w="100%" style={{ display: "flex", flexDirection: "column" }}>
      {view === "2d" ? floorPlan : <PreviewBoundary fallback={floorPlan}>
        <Box className={styles.planBackdrop}>
          <Canvas events={canvasEvents} shadows={!activeModel} camera={{ position: [8, 13, 15], fov: 36 }} dpr={[1, 1.75]} frameloop="demand" style={{ touchAction: "none" }}>
            <hemisphereLight args={["#fffaf0", "#a49c8f", activeModel ? 1.8 : 1.25]} />
            <directionalLight position={[-5, 8, 5]} intensity={2.2} castShadow={!activeModel}
              shadow-mapSize-width={1024} shadow-mapSize-height={1024}
              shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9}
              shadow-camera-near={0.1} shadow-camera-far={30} shadow-bias={-0.00025} shadow-normalBias={0.018} />
            <OrbitControls makeDefault enableDamping enablePan={false} minDistance={1.5} maxPolarAngle={Math.PI * 0.49} />
              {activeModel ? (
                <PreviewBoundary key={activeModel} fallback={sample} onError={() => setFailedUrl(activeModel)}>
                  <Suspense fallback={<Html center><span role="status" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{t.loading}</span></Html>}>
                    <Bounds fit clip observe margin={1.16}><ApartmentModel url={activeModel} /></Bounds>
                  </Suspense>
                </PreviewBoundary>
              ) : sample}
          </Canvas>
        </Box>
        <Box px="sm" pb="xs" ta="center" style={{ flexShrink: 0 }}>
          <Text size="xs" fw={600}>{activeModel ? t.template : t.illustration}</Text>
          <Text size="xs">{t.controls}</Text>
        </Box>
      </PreviewBoundary>}
    </Box>
  );
}
