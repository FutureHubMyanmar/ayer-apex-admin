import { dashboardCatalog } from "./catalog";
import type { SummaryFilter } from "./schemas";

/** Filters already-aggregated report rows. These do not change the underlying query. */
export function validSummaryFilters(source: keyof typeof dashboardCatalog, filters: readonly SummaryFilter[]) {
  if (filters.length > 8) return false;
  const dimensions: readonly string[] = dashboardCatalog[source].dimensions;
  const measures: readonly string[] = dashboardCatalog[source].measures;
  return filters.every(filter => dimensions.includes(filter.field)
    ? typeof filter.value === "string" && ["eq", "neq", "contains"].includes(filter.operator)
    : measures.includes(filter.field) && typeof filter.value === "number" && Number.isFinite(filter.value) &&
      ["eq", "neq", "gt", "gte", "lt", "lte"].includes(filter.operator));
}

export function applySummaryFilters<T extends Record<string, unknown>>(rows: readonly T[], filters: readonly SummaryFilter[]): T[] {
  return rows.filter(row => filters.every(filter => {
    const value = row[filter.field];
    if (typeof value !== typeof filter.value || value == null) return false;
    if (typeof value === "string" && typeof filter.value === "string") {
      const left = value.toLocaleLowerCase(), right = filter.value.toLocaleLowerCase();
      if (filter.operator === "eq") return left === right;
      if (filter.operator === "neq") return left !== right;
      return filter.operator === "contains" && left.includes(right);
    }
    if (typeof value !== "number" || typeof filter.value !== "number" || !Number.isFinite(value)) return false;
    switch (filter.operator) {
      case "eq": return value === filter.value;
      case "neq": return value !== filter.value;
      case "gt": return value > filter.value;
      case "gte": return value >= filter.value;
      case "lt": return value < filter.value;
      case "lte": return value <= filter.value;
      default: return false;
    }
  }));
}
