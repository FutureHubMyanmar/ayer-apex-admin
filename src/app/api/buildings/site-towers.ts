// Physical order in the shared condo model: Tower C (Sapphire), Tower D (Ruby).
export const SITE_TOWER_CODES = ["BLD-001", "BLD-002"] as const;

export function siteTowerFor(code: string) {
  const index = SITE_TOWER_CODES.findIndex((towerCode) => towerCode === code);
  return index < 0 ? undefined : { index, count: SITE_TOWER_CODES.length };
}
