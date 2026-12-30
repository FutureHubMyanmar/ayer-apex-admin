// Field choices mirror the server's allowlist. Server authorization remains
// authoritative for every request.
export const dashboardCatalog = {
  "management.monthly": { label: "Monthly finance", dimensions: ["month"], measures: ["bills", "billed", "collected", "outstanding", "cash"] },
  "management.weekly": { label: "Weekly finance", dimensions: ["week"], measures: ["bills", "billed", "collected", "outstanding"] },
  "management.aging": { label: "Outstanding aging", dimensions: ["band"], measures: ["bills", "outstanding"] },
  "management.byType": { label: "Bill type", dimensions: ["type"], measures: ["bills", "billed", "collected", "outstanding"] },
  "management.towers": { label: "Tower finance", dimensions: ["tower"], measures: ["bills", "billed", "collected", "outstanding"] },
  "management.occupancy": { label: "Current occupancy", dimensions: ["tower"], measures: ["units", "occupied", "available", "other"] },
  "management.maintenance": { label: "Maintenance", dimensions: ["category"], measures: ["requests", "completed", "awaitingApproval", "open", "cost"] },
  "management.visitors": { label: "Visitors", dimensions: ["day"], measures: ["checkIns", "checkOuts", "passes", "deliveries"] },
} as const;
