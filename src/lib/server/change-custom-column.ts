import { Prisma } from "@prisma/client";
import { validColumnValue, type CustomColumn } from "../custom-columns";
import { bookingTypes, priceKey } from "./booking-bill";
import { HttpError } from "./session";
import type { Tx } from "./resources/types";

const selections = [
  ["UnitType", "customFields"], ["ResidentType", "customFields"], ["StaffType", "customFields"],
  ["DocumentType", "customFields"], ["PaymentType", "customFields"], ["PaymentMethod", "customFields"],
  ["UtilityBillType", "customFields"], ["RequestType", "customFields"],
  ["Facility", "bookingCustomFields"], ["Amenity", "bookingCustomFields"],
] as const;

function checkCollision(labels: string[], next: CustomColumn | null, oldName: string) {
  if (next && next.name !== oldName && labels.includes(next.name))
    throw new HttpError(409, "A record already uses the new name for another field.");
}

function replaceLabels(labels: string[], oldName: string, next: CustomColumn | null) {
  checkCollision(labels, next, oldName);
  return next ? labels.map(label => label === oldName ? next.name : label) : labels.filter(label => label !== oldName);
}

export async function changeCustomColumn(tx: Tx, old: CustomColumn, next: CustomColumn | null) {
  const current = await tx.customColumn.findUnique({ where: { field: old.field } });
  if (!current || current.name !== old.name || current.type !== old.type)
    throw new HttpError(409, "Column changed. Refresh and try again.");

  if (!next || next.name !== old.name) {
    for (const [model, property] of selections) {
      // Identifiers come exclusively from the fixed list above.
      const table = Prisma.raw('"' + model + '"');
      const column = Prisma.raw('"' + property + '"');
      if (next) {
        const conflicts = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM ${table}
          WHERE ${old.name} = ANY(${column}) AND ${next.name} = ANY(${column}) LIMIT 1`;
        if (conflicts.length) throw new HttpError(409, "A master record already uses the new field name.");
      }
      const replacement = next ? Prisma.sql`array_replace(${column}, ${old.name}::text, ${next.name}::text)`
        : Prisma.sql`array_remove(${column}, ${old.name}::text)`;
      await tx.$executeRaw`UPDATE ${table} SET ${column} = ${replacement}, "updatedAt" = CURRENT_TIMESTAMP WHERE ${old.name} = ANY(${column})`;
    }
    const settings = await tx.setting.findMany({ where: { key: { in: ["electricity-meter", ...Object.keys(bookingTypes).map(priceKey)] } } });
    for (const setting of settings) {
      const value = setting.value;
      if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.customFields)) continue;
      const labels = value.customFields as string[];
      if (labels.includes(old.name)) await tx.setting.update({ where: { key: setting.key },
        data: { value: { ...value, customFields: replaceLabels(labels, old.name, next) } as Prisma.InputJsonObject } });
    }
    // Published master forms keep their custom-fields list as JSON text in module metadata.
    const moduleIds = ["unit-types", "resident-types", "staff-types", "document-types", "payment-types",
      "payment-methods", "utility-bill-types", "request-types"].map(resource => "builtin:" + resource);
    const configured = await tx.configuredRecord.findMany({ where: { moduleId: { in: moduleIds },
      values: { path: ["custom-fields"], string_contains: old.name } }, select: { id: true, values: true } });
    for (const record of configured) {
      const values = record.values;
      if (!values || typeof values !== "object" || Array.isArray(values) || typeof values["custom-fields"] !== "string") continue;
      let labels: unknown;
      try { labels = JSON.parse(values["custom-fields"]); } catch { continue; }
      if (!Array.isArray(labels) || !labels.includes(old.name) || !labels.every(label => typeof label === "string")) continue;
      await tx.configuredRecord.update({ where: { id: record.id }, data: { version: { increment: 1 },
        values: { ...values, "custom-fields": JSON.stringify(replaceLabels(labels, old.name, next)) } as Prisma.InputJsonObject } });
    }
  }

  for (const [model, property] of [
    ["MaintenanceRequest", "customValues"], ["Payment", "customValues"], ["Payment", "masterValues"],
    ...["Unit", "Resident", "Staff", "Document", "UtilityBill", "AmenityBooking"].map(model => [model, "masterValues"]),
  ]) {
    const column = Prisma.raw('"' + property + '"');
    const table = Prisma.raw('"' + model + '"');
    const records = await tx.$queryRaw<{ id: string; customValues: { label: string; value: string; field?: string }[] }[]>`
      SELECT id, ${column} AS "customValues" FROM ${table} WHERE ${column} @> ${JSON.stringify([{ field: old.field }])}::jsonb
      OR ${column} @> ${JSON.stringify([{ label: old.name }])}::jsonb`;
    for (const row of records) {
      checkCollision(row.customValues.map(v => v.label), next, old.name);
      const values = row.customValues.map(entry => {
        if (entry.field !== old.field && (entry.field || entry.label !== old.name)) return entry;
        if (!next) return { label: entry.label, value: entry.value };
        if (next.type !== old.type && !validColumnValue(next.type, entry.value))
          throw new HttpError(409, "Saved values are incompatible with the selected type.");
        return { ...entry, field: next.field, label: next.name };
      });
      await tx.$executeRaw`UPDATE ${table} SET ${column} = ${JSON.stringify(values)}::jsonb, "updatedAt" = CURRENT_TIMESTAMP WHERE id = ${row.id}`;
    }
  }
  if (next) return tx.customColumn.update({ where: { field: old.field }, data: next });
  return tx.customColumn.delete({ where: { field: old.field } });
}
