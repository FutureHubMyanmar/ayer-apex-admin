import type { Layout } from "./types";

type Placeable = { id: string; unitNumber: string; layout: Layout | null };

/**
 * Resolves every unit's cell rectangle on its floor. Units with a saved layout
 * keep it; the rest fill the first free cells row by row (in unit-number order),
 * growing extra rows past the grid when it is full so no unit disappears.
 */
export function resolveFloorLayout<T extends Placeable>(units: T[], cols: number, rows: number): Map<string, Layout> {
  const result = new Map<string, Layout>();
  const taken = new Set<string>();
  const mark = (l: Layout) => {
    for (let x = Math.floor(l.x); x < Math.ceil(l.x + l.w); x++)
      for (let y = Math.floor(l.y); y < Math.ceil(l.y + l.d); y++) taken.add(`${x},${y}`);
  };

  const sorted = [...units].sort((a, b) => a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true }));
  for (const u of sorted) {
    if (u.layout) {
      result.set(u.id, u.layout);
      mark(u.layout);
    }
  }
  let cursor = 0;
  for (const u of sorted) {
    if (u.layout) continue;
    // Bounded search; extra rows beyond `rows` are allowed when the grid is full
    while (taken.has(`${cursor % cols},${Math.floor(cursor / cols)}`) && cursor < cols * (rows + 200)) cursor++;
    const l = { x: cursor % cols, y: Math.floor(cursor / cols), w: 1, d: 1 };
    result.set(u.id, l);
    mark(l);
  }
  return result;
}

/** True when two cell rectangles overlap. */
export const overlaps = (a: Layout, b: Layout) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

/** Normalizes a unit number or 3D object name for matching ("A-101", "a_101", "Unit A101" -> "A101"). */
export const normalizeName = (s: string) => s.toUpperCase().replace(/^UNIT[\s_-]*/, "").replace(/[^A-Z0-9]/g, "");
