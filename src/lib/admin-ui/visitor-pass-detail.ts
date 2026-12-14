type PassDetailRow = Record<string, unknown> & { _raw?: Record<string, unknown> };

export type VisitorPassActivity = {
  title: string;
  timestamp: string;
  description?: string;
  kind?: string;
};

/** Treat the placeholders used by the resource API as missing data. */
export function detailText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text && text !== "-" && text !== "—" ? text : undefined;
}

export function visitorPassValidityLabel(row: PassDetailRow, field: "validFrom" | "validTo") {
  const date = detailText(row[field]);
  const time = detailText(row[`${field}Time`]);
  return date && time ? `${date} ${time}` : date;
}

/** Optional fields are displayed only when the API supplies actual values. */
export function visitorPassOptionalDetails(row: PassDetailRow) {
  const get = (key: string) => row[key] ?? row._raw?.[key];
  const count = (value: unknown) =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
  const zones = get("authorizedZones");
  const activities = get("activityEvents");

  return {
    idVerified: get("idVerified") === true || get("identityVerified") === true,
    guardNotes: detailText(get("guardNotes")) ?? detailText(get("securityNotes")),
    remainingUses: count(get("remainingUses")),
    totalUses: count(get("totalUses")),
    authorizedZones: Array.isArray(zones)
      ? zones.map((zone) => detailText(typeof zone === "object" && zone !== null ? zone.name : zone)).filter((zone): zone is string => !!zone)
      : [],
    auditId: detailText(get("auditId")),
    createdAt: detailText(get("createdAt")),
    activityEvents: (Array.isArray(activities) ? activities : []).flatMap((event): VisitorPassActivity[] => {
      if (typeof event !== "object" || event === null) return [];
      const title = detailText(event.title);
      const timestamp = detailText(event.timestamp) ?? detailText(event.occurredAt);
      if (!title || !timestamp) return [];
      return [{ title, timestamp, description: detailText(event.description), kind: detailText(event.kind) }];
    }),
  };
}
