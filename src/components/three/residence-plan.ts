import { normalizeName } from "./layout";
import { isPenthouse } from "./penthouse-plan";
import type { SceneUnit } from "./types";

export type ApartmentSample = "07" | "11";
type Tower = "A" | "B";
type Box = readonly [x: number, y: number, width: number, height: number];

// MAX Residence, sheets 15–17. The two towers use the same stack order.
const stacks = ["2D", "3A", "2B", "2A", "2C", "2E", "2F", "2G", "2H", "3B", "3C"] as const;

// Drawing extents on a 1710-unit-wide sheet, in stack order. These frame
// the original drawing, not surveyed boundaries or area measurements.
const windows: Record<Tower, Box[]> = {
  A: [
    [605, 291, 142, 119], [570, 188, 178, 113], [446, 188, 127, 105],
    [324, 188, 105, 116], [324, 313, 105, 117], [363, 456, 105, 119],
    [484, 417, 105, 131], [363, 571, 105, 126], [484, 571, 105, 126],
    [362, 721, 115, 172], [475, 721, 115, 172],
  ],
  B: [
    [859, 660, 136, 122], [852, 769, 177, 117], [1026, 779, 129, 106],
    [1169, 768, 106, 117], [1169, 642, 106, 116], [1131, 498, 105, 116],
    [1010, 522, 106, 133], [1131, 376, 105, 126], [1010, 376, 106, 126],
    [1121, 178, 116, 173], [1008, 178, 116, 173],
  ],
};
const level23: Record<Tower, Box[]> = {
  A: [[604, 220, 143, 191], [444, 186, 251, 110], [322, 186, 110, 244]],
  B: [[849, 661, 148, 195], [939, 779, 221, 111], [1167, 634, 114, 255]],
};

export type ResidencePlan = {
  tower: Tower;
  level: number;
  code: string;
  sample: ApartmentSample;
  sheet: "09" | "10" | "11";
  bounds: Box;
};

export function residencePlan(
  unit: Pick<SceneUnit, "unitNumber" | "type" | "isOffice">,
  floor?: number | null,
): ResidencePlan | null {
  if (unit.isOffice || isPenthouse(unit)) return null;
  const match = /^([AB])(\d{1,2})(?:T\1JP([123])|(\d{2}))$/.exec(normalizeName(unit.unitNumber));
  if (!match) return null;
  const tower = match[1] as Tower;
  const level = Number(match[2]);
  if (level < 4 || level > 23 || (typeof floor === "number" && floor !== level)) return null;
  const jp = match[3];
  const slot = Number(jp ?? match[4]) - 1;
  if (jp && level !== 23) return null;
  if (level === 23 && !jp && (tower !== "B" || slot < 5)) return null;
  const layout = jp ? `JP${jp}` : stacks[slot];
  if (!layout) return null;
  return {
    tower, level, code: `T${tower}-${layout}`,
    sample: layout.startsWith("2") ? "07" : "11",
    sheet: level === 4 ? "09" : level === 23 ? "11" : "10",
    bounds: jp ? level23[tower][slot] : windows[tower][slot],
  };
}
