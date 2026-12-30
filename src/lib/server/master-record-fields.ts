import { customValuesSchema } from "./master-transaction-type";
import { validColumnValue } from "../custom-columns";
import { masterFieldSelectors } from "../master-field-context";
import { priceKey, readDefaultBookingPrice } from "./booking-bill";
import { meterSettings } from "../electricity-meter";
import { HttpError } from "./session";
import type { ResourceDef, Tx } from "./resources/types";

async function fieldLabels(tx: Tx, resource: string, selection: string) {
  const where = { id: selection };
  const select = { customFields: true };
  switch (resource) {
    case "units": return (await tx.unitType.findUnique({ where, select }))?.customFields;
    case "residents": return (await tx.residentType.findUnique({ where, select }))?.customFields;
    case "documents": return (await tx.documentType.findUnique({ where, select }))?.customFields;
    case "staff": return (await tx.staffType.findUnique({ where, select }))?.customFields;
    case "payments": return (await tx.paymentMethod.findUnique({ where, select }))?.customFields;
    case "internet-bills":
    case "entertainment-bills":
    case "utility-bills": {
      const type = await tx.utilityBillType.findFirst({ where: resource === "utility-bills" ? where :
        { name: { equals: resource === "internet-bills" ? "Internet" : "Entertainment", mode: "insensitive" } },
        select: { ...select, name: true } });
      if (type?.name.toLowerCase() !== "electricity") return type?.customFields;
      const settings = await tx.setting.findUnique({ where: { key: "electricity-meter" } });
      return [...type.customFields, ...(meterSettings.safeParse(settings?.value).data?.customFields ?? [])];
    }
    default: {
      const kind = resource.split("-")[0].toUpperCase();
      const defaults = await tx.setting.findUnique({ where: { key: priceKey(kind) } });
      const fields = readDefaultBookingPrice(defaults?.value).customFields;
      if (!selection.trim()) return fields;
      const name = { equals: selection.trim(), mode: "insensitive" as const };
      const select = { bookingCustomFields: true };
      const facilities = await tx.facility.findMany({ where: { name }, select });
      const amenities = await tx.amenity.findMany({ where: { title: name }, select });
      return [...fields, ...facilities.flatMap(item => item.bookingCustomFields), ...amenities.flatMap(item => item.bookingCustomFields)];
    }
  }
}

export async function masterRecordColumns(tx: Tx, resource: string, selection: string) {
  if (!Object.hasOwn(masterFieldSelectors, resource)) throw new HttpError(404, "Unknown master field source");
  const names = [...new Set(await fieldLabels(tx, resource, selection))];
  const columns = names.length ? await tx.customColumn.findMany({ where: { name: { in: names } } }) : [];
  return names.map(name => columns.find(column => column.name === name) ?? { name, type: "text", field: "" });
}

export function withMasterRecordFields(resource: string, def: ResourceDef): ResourceDef {
  return { ...def, schema: def.schema.extend({ masterValues: customValuesSchema.optional() }),
    async toData(input, tx, previous, session) {
      const { masterValues, ...rest } = input;
      const data = def.toData ? await def.toData(rest, tx, previous, session) : rest;
      const selector = masterFieldSelectors[resource];
      const selection = String((selector in data ? data[selector] : previous?.[selector]) ?? "");
      const changed = previous && selection !== String(previous[selector] ?? "");
      if (!masterValues && !changed) return data;
      const columns = await masterRecordColumns(tx, resource, selection);
      const old: { label: string; value: string; field?: string }[] = previous?.masterValues ?? [];
      const entries: typeof old = masterValues ?? old.filter(entry => columns.some(col => col.name === entry.label));
      data.masterValues = entries.filter(entry => entry.value.trim()).map(entry => {
        const column = columns.find(col => col.name === entry.label);
        if (!column) {
          const historical = !changed && old.find(item => item.label === entry.label);
          if (historical) return { ...historical, value: entry.value };
          throw new HttpError(400, "Custom fields changed. Reopen the form.");
        }
        if (!validColumnValue(column.type, entry.value)) throw new HttpError(400, "Invalid " + column.type + " for " + column.name);
        return { label: column.name, value: entry.value, ...(column.field && { field: column.field }) };
      });
      return data;
    },
  };
}
