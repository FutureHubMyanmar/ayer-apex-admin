"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useFrame, useThree, type ThreeElements } from "@react-three/fiber";
import { Vector3, type Camera, type Group, type Object3D } from "three";

type LabelProps = {
  children: ReactNode;
  position?: ThreeElements["group"]["position"];
  center?: boolean;
  style?: CSSProperties;
  zIndexRange?: [number, number];
  calculatePosition?: (anchor: Object3D, camera: Camera, size: { width: number; height: number }) => number[];
};

// Each effect owns its DOM container, including during Strict Mode effect replays.
export function Html({ children, position, center, style, zIndexRange = [16777271, 0], calculatePosition }: LabelProps) {
  const target = useThree(state => state.events.connected || state.gl.domElement.parentElement);
  const group = useRef<Group>(null);
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<Root>(null);
  const [point] = useState(() => new Vector3());

  useLayoutEffect(() => {
    if (!(target instanceof HTMLElement)) return;
    const element = document.createElement("div");
    element.style.cssText = "position:absolute;left:0;top:0;visibility:hidden";
    target.appendChild(element);
    const labelRoot = createRoot(element);
    host.current = element;
    root.current = labelRoot;
    return () => {
      host.current = null;
      root.current = null;
      element.remove();
      // Let the scene finish its commit before React DOM disposes this label.
      queueMicrotask(() => labelRoot.unmount());
    };
  }, [target]);

  useLayoutEffect(() => {
    root.current?.render(<div style={{ position: "absolute", transform: center ? "translate(-50%, -50%)" : undefined, ...style }}>{children}</div>);
  });

  useFrame(({ camera, size }) => {
    const anchor = group.current;
    const element = host.current;
    if (!anchor || !element) return;
    camera.updateMatrixWorld();
    anchor.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse);
    element.style.visibility = point.z > 0 ? "hidden" : "visible";
    const distance = point.length();
    point.applyMatrix4(camera.projectionMatrix);
    const [x, y] = calculatePosition?.(anchor, camera, size) ?? [(point.x + 1) * size.width / 2, (1 - point.y) * size.height / 2];
    element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const depth = (distance - camera.near) / (camera.far - camera.near);
    element.style.zIndex = String(Math.round(zIndexRange[0] + depth * (zIndexRange[1] - zIndexRange[0])));
  });

  return <group ref={group} position={position} />;
}
