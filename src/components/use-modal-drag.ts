"use client";

import { useEffect } from "react";

export function useModalDrag() {
  useEffect(() => {
    const offsets = new Map<HTMLElement, { x: number; y: number }>();
    const desktop = window.matchMedia("(min-width: 48em) and (any-pointer: fine)");
    const margin = 12;
    let drag: { id: number; header: HTMLElement; content: HTMLElement; left: number; top: number; width: number; height: number; offsetX: number; offsetY: number; startX: number; startY: number } | null = null;

    function start(event: PointerEvent) {
      if (drag || event.button !== 0 || event.pointerType === "touch" || !desktop.matches || !(event.target instanceof Element)) return;
      if (event.target.closest("button, a, input, select, textarea, [role=button]")) return;
      const header = event.target.closest<HTMLElement>(".mantine-Modal-header");
      const content = header?.closest<HTMLElement>(".mantine-Modal-content");
      if (!header || !content || content.closest("[data-full-screen]")) return;
      const { left, top, width, height } = content.getBoundingClientRect();
      const offset = offsets.get(content) ?? { x: 0, y: 0 };
      drag = { header, content, left, top, width, height, offsetX: offset.x, offsetY: offset.y, startX: event.clientX, startY: event.clientY, id: event.pointerId };
      header.setPointerCapture(event.pointerId);
      header.dataset.dragging = "true";
      event.preventDefault();
    }

    function move(event: PointerEvent) {
      if (!drag || drag.id !== event.pointerId) return;
      const clamp = (start: number, delta: number, size: number, viewport: number) =>
        Math.max(margin, Math.min(Math.max(margin, viewport - size - margin), start + delta)) - start;
      const x = drag.offsetX + clamp(drag.left, event.clientX - drag.startX, drag.width, window.innerWidth);
      const y = drag.offsetY + clamp(drag.top, event.clientY - drag.startY, drag.height, window.innerHeight);
      offsets.set(drag.content, { x, y });
      drag.content.style.translate = `${x}px ${y}px`;
    }

    function stop(event?: PointerEvent) {
      if (!drag || (event && event.pointerId !== drag.id)) return;
      const { header, id } = drag;
      drag = null;
      delete header.dataset.dragging;
      if (header.hasPointerCapture(id)) header.releasePointerCapture(id);
      for (const content of offsets.keys()) if (!content.isConnected) offsets.delete(content);
    }

    function reset() {
      stop();
      for (const content of offsets.keys()) content.style.removeProperty("translate");
      offsets.clear();
    }

    document.addEventListener("pointerdown", start);
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", stop);
    document.addEventListener("pointercancel", stop);
    document.addEventListener("lostpointercapture", stop);
    window.addEventListener("resize", reset);
    return () => {
      document.removeEventListener("pointerdown", start);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", stop);
      document.removeEventListener("pointercancel", stop);
      document.removeEventListener("lostpointercapture", stop);
      window.removeEventListener("resize", reset);
      reset();
    };
  }, []);
}
