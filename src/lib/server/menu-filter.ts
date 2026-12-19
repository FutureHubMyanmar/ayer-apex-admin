import { menuSpecs } from "@/lib/menu-list-specs";
import { filterApprovals, sortApprovals } from "@/lib/admin-ui/approval-list";
import { filterDeliveryLogs, sortDeliveryLogs, type DeliveryLogSort } from "@/lib/admin-ui/delivery-logs";
import type { ApprovalSortKey, ApprovalStatusFilter } from "@/lib/admin-ui/visitor-approval-nav";
import type { Row } from "./resources/types";

type RecordRow = Row & { id: string; _raw: Row };
const collators = {
  en: new Intl.Collator("en", { numeric: true, sensitivity: "base" }),
  my: new Intl.Collator("my", { numeric: true, sensitivity: "base" }),
  numeric: new Intl.Collator(undefined, { numeric: true }),
};

export function filterMenuRows(rows: RecordRow[], resource: string, params: URLSearchParams) {
  const spec = menuSpecs[resource];
  const start = params.get("start"), end = params.get("end");
  const term = params.get("q") ?? "";
  const search = (spec.trim ? term.trim() : term).toLocaleLowerCase();
  const filters = [...params].filter(([key, value]) => key.startsWith("f.") && value)
    .map(([key, value]) => [key.slice(2), value]);
  const tab = params.get("tab"), phone = params.get("phone");
  const key = params.get("sort");
  const direction = params.get("direction") === "desc" ? "desc" : "asc";
  const dated = (row: RecordRow) => {
    if (!start && !end) return true;
    const value = String(row[spec.date] ?? row._raw[spec.date] ?? "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && (!start || value >= start) && (!end || value <= end);
  };
  const unit = params.get("f.unit"), status = params.get("f.status");
  if (resource === "visitor-approvals") {
    const matches = filterApprovals(rows.filter(dated), { search, unit, status: (status ?? "All") as ApprovalStatusFilter });
    return sortApprovals(matches, key as ApprovalSortKey | null, direction);
  }
  if (resource === "deliveries") {
    const matches = filterDeliveryLogs(rows.filter(dated), { search, unit, item: params.get("f.item"), status });
    return sortDeliveryLogs(matches, key ? { key, direction } as DeliveryLogSort : null);
  }
  const result = rows.filter(row => {
    if (spec.tab && tab && row[spec.tab] !== tab) return false;
    if (phone && !String(row.phone ?? "").replace(/\D/g, "").includes(phone)) return false;
    if (filters.some(([field, value]) => String(row[field]) !== value)) return false;
    const matches = (field: string) => String(row[field] ?? "").toLocaleLowerCase().includes(search);
    // These legacy master lists applied the date condition to the name only.
    if (spec.legacyDate) return (dated(row) && matches("name")) || spec.search.slice(1).some(matches);
    if (!dated(row)) return false;
    if (!search) return true;
    if (resource === "visitor-passes" || resource === "work-orders") {
      return spec.search.map(field => row[field]).join(" ").toLocaleLowerCase().includes(search);
    }
    return spec.search.some(matches);
  });
  if (!key) return result;
  const field = (row: RecordRow) => {
    if (key === "amount" && ["late-fees", "maintenance-fees", "utility-bills", "internet-bills", "entertainment-bills"].includes(resource)) return Number(row._raw.amount ?? 0);
    if (resource === "visitors" && key === "entryTime") return row._raw.checkIn;
    if (["startAt", "validFrom", "validTo"].includes(key)) return row._raw[key] ?? row[key];
    return row[key];
  };
  const compare = ["staff", "visitors", "visitor-passes"].includes(resource)
    ? collators[params.get("lang") === "my" ? "my" : "en"].compare
    : ["internet-bills", "entertainment-bills", "preventive-tasks"].includes(resource) && key !== "amount"
      ? collators.numeric.compare : null;
  return result.sort((a, b) => {
    const left = field(a), right = field(b);
    const order = compare ? compare(left ?? "", right ?? "") : left < right ? -1 : left > right ? 1 : 0;
    return direction === "asc" ? order : -order;
  });
}
