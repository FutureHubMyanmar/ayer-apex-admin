import { parseHiddenColumns } from "./table-column-visibility";
import { detailText } from "./visitor-pass-detail";

const previousColumns = ["code", "visitor", "type", "validity", "status", "actions"];
const previousSeparateHostColumns = ["code", "visitor", "host", "type", "validity", "status", "actions"];

/** Preserve the old combined visitor/host preference when upgrading the table. */
export function migrateVisitorRegistrationColumns(raw: string): string {
  const hidden = parseHiddenColumns(raw, previousColumns, true);
  return JSON.stringify(hidden.includes("visitor") ? [...hidden, "host"] : hidden);
}

/** Carry the old validity visibility over to both date columns. */
export function migrateVisitorValidityColumns(raw: string): string {
  const hidden = parseHiddenColumns(raw, previousSeparateHostColumns, true);
  if (!hidden.includes("validity")) return JSON.stringify(hidden);
  return JSON.stringify([...hidden.filter((key) => key !== "validity"), "validFrom", "validTo"]);
}

/** Passes identify the host unit, rather than a specific resident. */
export function hostUnitDetailHref(unitNumber: unknown, unitId: unknown): string | undefined {
  const id = detailText(unitId);
  return detailText(unitNumber) && id ? `/dashboard/units/${encodeURIComponent(id)}` : undefined;
}
