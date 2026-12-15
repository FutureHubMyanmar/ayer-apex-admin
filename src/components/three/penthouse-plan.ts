import type { SceneUnit } from "./types";

export const penthouseAsset = "/floor-plans/Penthouse-417d46dd";

// The tower model identifies some penthouses only by unit number, with no saved type.
const penthouseName = /(?:^|[^a-z0-9])(?:pent?[ _-]*house|ph[ _-]+duplex)(?![a-z])|ပင့်ဟောက်စ်/i;

export function isPenthouse(unit: Pick<SceneUnit, "unitNumber" | "type" | "isOffice">) {
  return !unit.isOffice && (penthouseName.test(unit.unitNumber) || penthouseName.test(unit.type));
}
