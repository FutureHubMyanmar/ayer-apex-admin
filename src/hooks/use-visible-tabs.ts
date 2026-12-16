import { useEffect, useRef, useState } from "react";

// The measuring row contains every tab followed by the More trigger.
export function useVisibleTabs<T extends HTMLElement>(count: number) {
  const container = useRef<T>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(0);

  useEffect(() => {
    const nav = container.current;
    const row = measure.current;
    if (!nav || !row) return;
    // Measure all labels independently of which links are currently visible.
    const resize = () => {
      const available = nav.getBoundingClientRect().width;
      if (!available) return;
      const tabs = Array.from(row.children);
      const button = tabs.pop();
      if (!button) return;
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const buttonWidth = button.getBoundingClientRect().width;
      let width = row.getBoundingClientRect().width - buttonWidth - gap;
      if (width <= available) return setVisible(tabs.length);
      width += buttonWidth + gap;
      while (tabs.length && width > available) {
        width -= tabs.pop()!.getBoundingClientRect().width + gap;
      }
      setVisible(tabs.length);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(nav);
    observer.observe(row);
    for (const label of Array.from(row.children)) observer.observe(label);
    return () => observer.disconnect();
  }, [count]);

  return { container, measure, visible };
}
