import { validColumnValue } from "../custom-columns";
import { z } from "zod";
import { HttpError } from "./session";
import type { Row, Tx } from "./resources/types";

export const customValuesSchema = z.array(z.object({
  label: z.string().trim().min(1).max(100),
  value: z.string().max(2000),
})).max(100).refine(values => new Set(values.map(field => field.label)).size === values.length, "Duplicate custom field");

export async function applyMasterType(input: Row, tx: Tx, kind: "request" | "payment", before?: Row | null) {
  const key = kind === "request" ? "requestTypeId" : "paymentTypeId";
  if (input[key] === undefined && input.customValues === undefined) return;
  const id = input[key] === undefined ? before?.[key] : input[key];
  const changed = (before?.[key] ?? null) !== (id ?? null);
  if (kind === "request" && before?.approvedAt && changed) throw new HttpError(400, "Request type is fixed after approval");
  if (!id) {
    if (changed && kind === "request") throw new HttpError(400, "Select a request type");
    if (input.customValues?.length) throw new HttpError(400, "Select a type before adding custom fields");
    if (changed) input.customValues = [];
    return;
  }
  const select = { name: true, status: true, customFields: true };
  const type = kind === "request" ? await tx.requestType.findUnique({ where: { id }, select })
    : await tx.paymentType.findUnique({ where: { id }, select });
  if (!type || (changed && type.status !== "Active")) throw new HttpError(400, "Select an active type");
  const previous: { label: string; value: string }[] = changed ? [] : before?.customValues ?? [];
  if (input.customValues) {
    const labels = new Set([...type.customFields, ...previous.map(field => field.label)]);
    if (input.customValues.some((field: { label: string }) => !labels.has(field.label))) throw new HttpError(400, "Custom field definitions have changed. Reload the form.");
    const entries: { label: string; value: string }[] = input.customValues.filter((field: { value: string }) => field.value.trim());
    const columns = entries.length ? await tx.customColumn.findMany({ where: { name: { in: entries.map(e => e.label) } } }) : [];
    input.customValues = entries.map(entry => {
      const column = columns.find(c => c.name === entry.label);
      if (!column) return entry;
      if (!validColumnValue(column.type, entry.value) && !previous.some(old => old.label === entry.label && old.value === entry.value))
        throw new HttpError(400, "Invalid " + column.type + " for " + entry.label);
      return { ...entry, field: column.field };
    });
  } else if (changed) input.customValues = [];
  if (kind === "request") {
    input.category = changed ? type.name : before?.category ?? type.name;
    const others = input.categories ?? before?.categories ?? [];
    input.categories = [...new Set([input.category, ...others.filter((name: string) => !changed || name !== before?.category)])];
  }
}

export function displayCustomValues(fields?: { label: string; value: string }[]) {
  return fields?.map(field => field.label + ": " + field.value).join("\n") || undefined;
}
