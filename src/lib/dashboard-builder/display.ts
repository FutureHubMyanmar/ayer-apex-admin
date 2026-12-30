const labels: Record<string, string> = {
  month: "Month", week: "Week", day: "Date", tower: "Tower", band: "Aging band",
  type: "Bill type", category: "Category", bills: "Bills", billed: "Billed",
  collected: "Collected on bills", outstanding: "Outstanding", cash: "Cash received",
  units: "Units", occupied: "Occupied", available: "Available", other: "Other",
  requests: "Requests", completed: "Completed", awaitingApproval: "Awaiting approval",
  open: "Open", cost: "Cost", checkIns: "Check-ins", checkOuts: "Check-outs",
  passes: "Passes", deliveries: "Deliveries",
  overdue: "Overdue", over90: "Over 90 days", undated: "No due date", preventiveSchedules: "Preventive schedules",
  billingChange: "Billing change (%)", collectionRate: "Collection rate (%)", occupancyRate: "Occupancy (%)",
  completionRate: "Completion (%)", share: "Share (%)",
};

const moneyFields = new Set(["billed", "collected", "outstanding", "cash", "cost", "overdue", "over90", "undated"]);
export const percentageFields = new Set(["billingChange", "collectionRate", "occupancyRate", "completionRate", "share"]);

export function compatibleKpiDenominators(measure: string, fields: readonly string[]) {
  if (percentageFields.has(measure)) return [];
  return fields.filter(field => !percentageFields.has(field) && moneyFields.has(field) === moneyFields.has(measure));
}

export function fieldLabel(field: string) {
  return labels[field] ?? field;
}

export function formatDashboardValue(value: unknown, field: string, currency: string) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value == null ? "—" : String(value);
  if (percentageFields.has(field)) return value.toFixed(1) + "%";
  const formatted = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return moneyFields.has(field) && currency ? formatted + " " + currency : formatted;
}

export function sortDashboardRows<T extends Record<string, unknown>>(rows: readonly T[], field: string, direction: "asc" | "desc"): T[] {
  return [...rows].sort((a, b) => {
    const left = a[field], right = b[field];
    if (left == null && right == null) return 0;
    if (left == null) return 1;
    if (right == null) return -1;
    const comparison = typeof left === "number" && typeof right === "number"
      ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
    return direction === "asc" ? comparison : -comparison;
  });
}

export function calculateKpi(
  rows: readonly Record<string, unknown>[], measure: string, aggregation: "last" | "sum", denominator?: string,
): number | null {
  const value = (field: string) => {
    const selected = aggregation === "last" ? rows.slice(-1) : rows;
    if (!selected.length || selected.some(row => typeof row[field] !== "number" || !Number.isFinite(row[field]))) return null;
    return selected.reduce((sum, row) => sum + (row[field] as number), 0);
  };
  const numerator = value(measure);
  if (numerator === null) return null;
  if (!denominator) return numerator;
  if (!compatibleKpiDenominators(measure, [denominator]).length) return null;
  const divisor = value(denominator);
  return divisor ? numerator / divisor * 100 : null;
}
