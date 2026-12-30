"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { canvasEvents } from "./canvas-events";
import { OrbitControls, useTexture } from "@react-three/drei";
import { Html } from "./scene-html";
import { ActionIcon, Box, Group, Tooltip } from "@mantine/core";
import { IconMaximize, IconRotate360, IconZoomIn, IconZoomOut } from "@tabler/icons-react";
import * as THREE from "three";

/**
 * Viewer for equirectangular 360° photos: the image is mapped onto the inside
 * of a sphere and the camera sits at its centre. Drag to look around, scroll or
 * use the buttons to zoom.
 */
export default function PanoramaViewer({ url, height = 520 }: { url: string; height?: number | string }) {
  const container = useRef<HTMLDivElement>(null);
  const [fov, setFov] = useState(75);
  const [autoRotate, setAutoRotate] = useState(true);
  const zoom = (delta: number) => setFov((f) => Math.min(100, Math.max(30, f + delta)));

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY > 0 ? 4 : -4);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <Box ref={container} pos="relative" h={height} style={{ borderRadius: 8, overflow: "hidden", background: "#111" }}>
      <Canvas events={canvasEvents} camera={{ position: [0, 0, 0.1], fov }} style={{ touchAction: "none" }}>
        <FovSync fov={fov} />
        <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={-0.35} autoRotate={autoRotate} autoRotateSpeed={0.4} enableDamping />
        <Suspense fallback={<Html center><span style={{ color: "#fff", fontSize: 13 }}>Loading 360° photo…</span></Html>}>
          <Sphere url={url} />
        </Suspense>
      </Canvas>
      <Group gap={6} pos="absolute" bottom={12} right={12}>
        <Tooltip label="Auto rotate"><ActionIcon variant={autoRotate ? "filled" : "white"} color="apex" onClick={() => setAutoRotate((v) => !v)}><IconRotate360 size={18} /></ActionIcon></Tooltip>
        <Tooltip label="Zoom in"><ActionIcon variant="white" color="dark" onClick={() => zoom(-10)}><IconZoomIn size={18} /></ActionIcon></Tooltip>
        <Tooltip label="Zoom out"><ActionIcon variant="white" color="dark" onClick={() => zoom(10)}><IconZoomOut size={18} /></ActionIcon></Tooltip>
        <Tooltip label="Full screen"><ActionIcon variant="white" color="dark" onClick={() => container.current?.requestFullscreen?.()}><IconMaximize size={18} /></ActionIcon></Tooltip>
      </Group>
    </Box>
  );
}

function FovSync({ fov }: { fov: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useEffect(() => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }, [camera, fov]);
  return null;
}

function Sphere({ url }: { url: string }) {
  const texture = useTexture(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Flip the geometry itself (not the mesh) so the inner faces become front faces and the
  // image is not mirrored. A negative mesh scale would not work: three.js compensates for
  // mirrored objects and would keep culling the inside.
  const geometry = useMemo(() => new THREE.SphereGeometry(500, 64, 40).scale(-1, 1, 1), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}
