/** Property and resident resources that use the visitor admin design. */
export const visitorStyledResources = new Set([
  "buildings", "floors", "units", "facilities", "residents", "family-members", "move-requests", "panoramas",
]);

export const visitorResourcePaths: Record<string, { list: string; label: string }> = {
  buildings: { list: "/dashboard/buildings", label: "Building" },
  floors: { list: "/dashboard/floors", label: "Floor" },
  units: { list: "/dashboard/units", label: "Unit" },
  facilities: { list: "/dashboard/facilities", label: "Facility" },
  residents: { list: "/dashboard/residents/directory", label: "Resident" },
  "family-members": { list: "/dashboard/residents/family", label: "Family Member" },
  "move-requests": { list: "/dashboard/residents/move-in-out", label: "Move Request" },
};
