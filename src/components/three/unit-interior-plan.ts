import type { SceneUnit } from "./types";

type Vector = [number, number, number];
type Shape = "box" | "cylinder" | "shade" | "glass";
type Part = { position: Vector; size: Vector; color: string; shape: Shape };
type Room = { x: number; z: number; width: number; depth: number };
export type InteriorRoom = { id: string; kind: "living" | "bedroom" | "bathroom" | "office"; number: number; bounds: Room };
export type InteriorPlan = { width: number; depth: number; parts: Part[]; rooms: InteriorRoom[] };

const wood = "#ad7952";
const linen = "#f4eee2";
export const INTERIOR_WALL_COLOR = "#ede4d4";
const wall = INTERIOR_WALL_COLOR;
const teal = "#48736f";
const tile = "#acc6c1";

/** A furnished illustration. The saved floor-grid rectangle describes only the outer footprint. */
export function createInteriorPlan(unit: Pick<SceneUnit, "layout" | "bedrooms" | "bathrooms" | "type" | "isOffice">): InteriorPlan {
  const aspect = unit.layout && unit.layout.w > 0 && unit.layout.d > 0
    ? Math.min(1.8, Math.max(0.8, unit.layout.w / unit.layout.d)) : 1.35;
  const width = 9 * Math.sqrt(aspect);
  const depth = 9 / Math.sqrt(aspect);
  const parts: Part[] = [];
  const rooms: InteriorRoom[] = [];
  // All placements use the bottom, left and back edges in plan coordinates.
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, shape: Shape = "box") {
    parts.push({ position: [x + w / 2 - width / 2, y + h / 2, z + d / 2 - depth / 2], size: [w, h, d], color, shape });
  }
  // Furniture fits inside its room even on long or narrow footprints.
  function inRoom(room: Room) {
    return (x: number, y: number, z: number, w: number, h: number, d: number, color: string) =>
      box(room.x + x * room.width, y, room.z + z * room.depth, w * room.width, h, d * room.depth, color);
  }

  box(-0.12, -0.34, -0.12, width + 0.24, 0.34, depth + 0.24, "#765e4f");
  const planks = ["#d6b48c", "#e0c39e", "#dec09a", "#dabb96"];
  for (let i = 0; i < 24; i++) {
    box(width * i / 24, 0, 0, width / 24 - 0.015, 0.04, depth, planks[i % planks.length]);
  }
  // Glazed openings along the back wall, with timber frames, mullions and projecting sills.
  box(0, 0.04, 0, width, 0.71, 0.13, wall);
  box(0, 1.53, 0, width, 0.14, 0.13, wall);
  box(0, 0.75, 0, width * 0.10, 0.78, 0.13, wall);
  box(width * 0.46, 0.75, 0, width * 0.10, 0.78, 0.13, wall);
  box(width * 0.92, 0.75, 0, width * 0.08, 0.78, 0.13, wall);
  for (const x of [width * 0.10, width * 0.56]) {
    const opening = width * 0.36;
    box(x, 0.75, 0.055, opening, 0.78, 0.025, "#a5cdd4", "glass");
    box(x - 0.035, 0.72, 0, opening + 0.07, 0.07, 0.22, wood);
    box(x, 1.47, 0.03, opening, 0.06, 0.09, wood);
    for (const offset of [0, opening / 2 - 0.03, opening - 0.06]) {
      box(x + offset, 0.79, 0.03, 0.06, 0.68, 0.09, wood);
    }
  }
  box(0, 0.04, 0.13, 0.13, 1.15, depth - 0.13, wall);
  box(width - 0.13, 0.04, 0.13, 0.13, 0.38, depth - 0.13, wall);
  box(0, 0.04, depth - 0.13, width * 0.65, 0.25, 0.13, wall);
  box(width * 0.79, 0.04, depth - 0.13, width * 0.21, 0.25, 0.13, wall);

  const office = unit.isOffice || /office/i.test(unit.type);
  const studio = !office && (/studio/i.test(unit.type) || unit.bedrooms < 1);
  // Limit the detail in a single illustrative cutaway for unusually large records.
  const bedrooms = office ? 0 : studio ? 1 : Math.min(6, Math.max(0, unit.bedrooms));
  const bathrooms = Math.min(4, Math.max(0, unit.bathrooms));
  const privateRooms = Array.from({ length: bedrooms + bathrooms }, (_, i) => ({
    kind: i < bedrooms ? "bedroom" as const : "bathroom" as const,
    number: i < bedrooms ? i + 1 : i - bedrooms + 1,
  }));
  const rows = Math.ceil(privateRooms.length / 4);
  const privateDepth = rows === 0 ? 0 : depth * (rows > 1 ? 0.58 : office ? 0.29 : 0.47);
  for (let row = 0; row < rows; row++) {
    const rowRooms = privateRooms.slice(row * 4, row * 4 + 4);
    const rowWidth = office ? width * 0.44 : width;
    const roomWeight = (kind: string) => kind === "bedroom" ? 1.7 : 1;
    const totalWeight = rowRooms.reduce((sum, { kind }) => sum + roomWeight(kind), 0);
    let x = 0;
    rowRooms.forEach(({ kind, number }) => {
      const room = { x, z: row * privateDepth / rows, width: rowWidth * roomWeight(kind) / totalWeight, depth: privateDepth / rows };
      rooms.push({ id: `${kind}-${number}`, kind, number, bounds: room });
      const piece = inRoom(room);
      if (kind === "bedroom") {
        piece(0.18, 0.04, 0.16, 0.6, 0.24, 0.65, wood);
        piece(0.18, 0.28, 0.16, 0.6, 0.18, 0.65, linen);
        piece(0.18, 0.46, 0.45, 0.6, 0.06, 0.36, teal);
        piece(0.23, 0.46, 0.20, 0.49, 0.12, 0.15, "#fffcf4");
        piece(0.18, 0.04, 0.12, 0.6, 0.70, 0.04, wood);
        piece(0.81, 0.04, 0.18, 0.12, 0.37, 0.15, wood);
        const lampX = room.x + room.width * 0.87;
        const lampZ = room.z + room.depth * 0.255;
        const radius = Math.min(0.20, room.width * 0.06, room.depth * 0.07);
        box(lampX - radius * 0.45, 0.41, lampZ - radius * 0.45, radius * 0.9, 0.08, radius * 0.9, "#9b7746", "cylinder");
        box(lampX - 0.022, 0.49, lampZ - 0.022, 0.044, 0.19, 0.044, "#9b7746", "cylinder");
        box(lampX - radius, 0.68, lampZ - radius, radius * 2, 0.23, radius * 2, "#f3d7a1", "shade");
      } else {
        piece(0.02, 0.04, 0.03, 0.96, 0.03, 0.94, tile);
        piece(0.10, 0.07, 0.12, 0.39, 0.24, 0.57, "#fffdf6");
        piece(0.14, 0.31, 0.16, 0.31, 0.02, 0.49, "#c9dfdc");
        piece(0.66, 0.07, 0.12, 0.23, 0.49, 0.25, wood);
        piece(0.64, 0.56, 0.11, 0.27, 0.08, 0.27, linen);
      }
      if (!(studio && kind === "bedroom")) piece(0, 0.04, 0.97, 0.67, 0.66, 0.03, wall);
      if (room.x + room.width < width - 0.01) box(x + room.width - 0.08, 0.04, room.z + 0.1, 0.08, 0.89, room.depth - 0.1, wall);
      x += room.width;
    });
  }

  const commonBounds = { x: 0.15, z: privateDepth + 0.12, width: width - 0.30, depth: depth - privateDepth - 0.30 };
  const commonKind = office ? "office" : "living";
  rooms.unshift({ id: commonKind, kind: commonKind, number: 1, bounds: commonBounds });
  const common = inRoom(commonBounds);
  if (office) {
    for (const x of [0.12, 0.52]) {
      common(x + 0.04, 0.04, 0.38, 0.20, 0.56, 0.11, teal);
      common(x, 0.60, 0.30, 0.28, 0.11, 0.29, wood);
      common(x + 0.09, 0.71, 0.37, 0.10, 0.26, 0.02, "#38484a");
      common(x + 0.08, 0.04, 0.65, 0.12, 0.39, 0.12, teal);
      common(x + 0.08, 0.43, 0.75, 0.12, 0.30, 0.025, teal);
    }
  } else {
    common(0.06, 0.04, 0.13, 0.46, 0.025, 0.73, "#c4b49c");
    common(0.10, 0.07, 0.18, 0.12, 0.37, 0.58, teal);
    common(0.08, 0.07, 0.18, 0.03, 0.67, 0.58, teal);
    for (const z of [0.18, 0.71]) common(0.10, 0.44, z, 0.12, 0.17, 0.05, teal);
    common(0.11, 0.44, 0.24, 0.06, 0.17, 0.13, "#dd9975");
    common(0.31, 0.07, 0.37, 0.09, 0.27, 0.23, "#82664d");
    common(0.29, 0.34, 0.34, 0.14, 0.07, 0.30, wood);
    common(0.63, 0.04, 0.03, 0.33, 0.65, 0.17, "#87a59b");
    common(0.62, 0.69, 0.025, 0.35, 0.07, 0.18, linen);
    common(0.68, 0.76, 0.06, 0.08, 0.012, 0.10, "#485554");
    common(0.82, 0.76, 0.06, 0.09, 0.012, 0.10, "#a8b6b2");
    common(0.74, 0.04, 0.45, 0.10, 0.53, 0.16, wood);
    common(0.69, 0.57, 0.41, 0.20, 0.08, 0.24, wood);
    for (const z of [0.27, 0.69]) common(0.75, 0.04, z, 0.08, 0.36, 0.11, teal);
  }
  return { width, depth, parts, rooms };
}
