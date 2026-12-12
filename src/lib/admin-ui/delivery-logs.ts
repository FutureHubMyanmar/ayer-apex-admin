import { detailText } from "./visitor-pass-detail";

export type DeliveryLogRow = {
  id: string;
  code?: unknown;
  company?: unknown;
  unit?: unknown;
  item?: unknown;
  status?: unknown;
  driverName?: unknown;
  recipientName?: unknown;
  arrival?: unknown;
  _raw?: Record<string, unknown>;
};

export type DeliveryLogFilters = { search: string; unit: string | null; item: string | null; status: string | null };
export type DeliveryLogSortKey = "code" | "company" | "unit" | "item" | "arrival" | "status";
export type DeliveryLogSort = { key: DeliveryLogSortKey; direction: "asc" | "desc" };

/** Filter displayed records while accepting missing optional API fields. */
export function filterDeliveryLogs<Row extends DeliveryLogRow>(rows: readonly Row[], filters: DeliveryLogFilters): Row[] {
  const query = filters.search.trim().toLocaleLowerCase();
  return rows.filter((row) => {
    const searchable = [row.code, row.company, row.driverName, row.recipientName, row.unit, row.item]
      .map((field) => detailText(field) ?? "").join(" ").toLocaleLowerCase();
    return (!query || searchable.includes(query)) && (!filters.unit || detailText(row.unit) === filters.unit)
      && (!filters.item || detailText(row.item) === filters.item) && (!filters.status || detailText(row.status) === filters.status);
  });
}

/** Sort timestamps by the original instant, not the formatted 12-hour display text. */
export function sortDeliveryLogs<Row extends DeliveryLogRow>(rows: readonly Row[], sort: DeliveryLogSort | null): Row[] {
  if (!sort) return [...rows];
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const direction = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sort.key === "arrival") {
      const timestamp = (row: Row) => {
        const raw = row._raw?.arrival;
        if (typeof raw !== "string" || !raw.trim()) return null;
        const time = Date.parse(raw);
        return Number.isNaN(time) ? null : time;
      };
      const left = timestamp(a), right = timestamp(b);
      return left === null ? (right === null ? 0 : 1) : right === null ? -1 : (left - right) * direction;
    }
    const left = detailText(a[sort.key]), right = detailText(b[sort.key]);
    return !left ? (!right ? 0 : 1) : !right ? -1 : collator.compare(left, right) * direction;
  });
}
