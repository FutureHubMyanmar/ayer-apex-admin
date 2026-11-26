export const buildingOrder = [{ name: "asc" as const }, { id: "asc" as const }];

// The original two-building site shares one model. Other sites use each building's own model by default.
export function siteTowerFor(id: string, towers: { id: string }[]) {
  if (towers.length !== 2) return undefined;
  const index = towers.findIndex((tower) => tower.id === id);
  return index < 0 ? undefined : { index, count: towers.length };
}
