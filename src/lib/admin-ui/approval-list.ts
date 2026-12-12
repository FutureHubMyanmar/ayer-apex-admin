import { detailText } from "./visitor-pass-detail";
import type { ApprovalSortKey, ApprovalStatusFilter } from "./visitor-approval-nav";

type ApprovalRow = {
  id: string;
  code?: unknown;
  visitor?: unknown;
  hostUnit?: unknown;
  gate?: unknown;
  requestedAt?: unknown;
  status?: unknown;
  _raw?: Record<string, unknown>;
};

export function filterApprovals<Row extends ApprovalRow>(rows: readonly Row[], filters: { search: string; unit: string | null; status: ApprovalStatusFilter }): Row[] {
  const search = filters.search.trim().toLocaleLowerCase();
  return rows.filter((row) => {
    const searchable = [row.code, row.visitor].map((field) => detailText(field) ?? "").join(" ").toLocaleLowerCase();
    return (!search || searchable.includes(search))
      && (!filters.unit || detailText(row.hostUnit) === filters.unit)
      && (filters.status === "All" || detailText(row.status) === filters.status);
  });
}

export function sortApprovals<Row extends ApprovalRow>(rows: readonly Row[], sort: ApprovalSortKey | null, direction: "asc" | "desc"): Row[] {
  if (!sort) return [...rows];
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const multiplier = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sort === "requestedAt") {
      const parse = (row: Row) => {
        const value = detailText(row._raw?.requestedAt);
        if (!value) return null;
        const timestamp = Date.parse(value);
        return Number.isFinite(timestamp) ? timestamp : null;
      };
      const left = parse(a), right = parse(b);
      return left === null ? (right === null ? 0 : 1) : right === null ? -1 : (left - right) * multiplier;
    }
    const left = detailText(a[sort]), right = detailText(b[sort]);
    return !left ? (!right ? 0 : 1) : !right ? -1 : collator.compare(left, right) * multiplier;
  });
}
