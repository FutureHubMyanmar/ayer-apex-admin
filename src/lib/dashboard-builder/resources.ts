// Only bundled, public floor plans can be embedded. Configs store IDs, never HTML or URLs.
export const resourceIds = ["unit07", "unit11", "penthouse"] as const;
export const dashboardResources = {
  unit07: { title: "Unit 07", asset: "/floor-plans/Unit07", start: "Overview" },
  unit11: { title: "Unit 11", asset: "/floor-plans/Unit11", start: "Overview" },
  penthouse: { title: "Duplex penthouse", asset: "/floor-plans/Penthouse-417d46dd", start: "Lower" },
} as const;
