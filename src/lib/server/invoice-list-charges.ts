import type { Prisma } from "@prisma/client";
import { appDayjs } from "@/lib/date-time";
import { chargeName } from "@/lib/invoice-charge";
import { billingMonth } from "./invoice-bills";
import type { Row, Tx } from "./resources/types";

export const chargeResources = new Set(["utility-bills", "internet-bills", "entertainment-bills",
  "maintenance-fees", "late-fees", "parking-fees"]);

export async function utilityChargeNames(tx: Tx) {
  const types = new Map<string, string>();
  for (const { name } of await tx.utilityBillType.findMany({ select: { name: true } })) {
    types.set(chargeName(name.trim() + " Bill"), name);
  }
  for (const name of ["Internet", "Entertainment"]) types.set(chargeName(name + " Bill"), name);
  return types;
}

export function chargeCategory(description: string, types: Map<string, string>) {
  const label = chargeName(description);
  if (["maintenance fee", "monthly maintenance fee"].includes(label)) return "maintenance-fees";
  if (description.trim().toLowerCase() === "parking fee") return "parking-fees";
  if (description.trim().toLowerCase() === "late fee") return "late-fees";
  if (types.has(label)) return "utility-bills";
}

export function chargeMonth(description: string, issueDate: Date) {
  const period = description.match(/\(([^()]+)\)\s*$/)?.[1] ?? description.match(/^maintenance fee - (\d{4}-\d{1,2})/i)?.[1];
  return billingMonth(period ?? "")?.key ?? appDayjs(issueDate).format("YYYY-MM");
}

// Read-only projections. Linked lines already have their own payable record.
export async function invoiceListCharges(tx: Tx, resource: string, scope: Prisma.InvoiceWhereInput = {}): Promise<Row[]> {
  const service = resource === "internet-bills" ? "Internet" : resource === "entertainment-bills" ? "Entertainment" : null;
  const maintenance = resource === "maintenance-fees";
  const late = resource === "late-fees";
  const parking = resource === "parking-fees";
  const description = parking ? { equals: "Parking Fee" } : maintenance ? { contains: "maintenance" } : late ? { equals: "Late Fee" }
    : service ? { equals: service + " Bill" } : { endsWith: " Bill" };
  const items = await tx.invoiceItem.findMany({
    where: {
      sourceKey: null,
      description: { ...description, mode: "insensitive" },
      invoice: { AND: [scope, { status: { not: "Cancelled" } }] },
    },
    select: {
      id: true, description: true, quantity: true, unitPrice: true,
      invoice: { select: {
        id: true, code: true, unitId: true, unit: { select: { unitNumber: true } },
        residentId: true, resident: { select: { name: true } },
        issueDate: true, dueDate: true, createdAt: true, status: true,
      } },
    },
  });
  const types = items.length && !maintenance && !late && !parking ? await utilityChargeNames(tx) : new Map<string, string>();
  const rows: Row[] = [];
  for (const { id, description, quantity, unitPrice, invoice } of items) {
    if (chargeCategory(description, types) !== (service ? "utility-bills" : resource)) continue;
    const name = types.get(chargeName(description));
    const residents = invoice.resident ? [{ id: invoice.residentId, name: invoice.resident.name }] : [];
    rows.push({
      id: "invoice-item:" + id, invoiceId: invoice.id, code: invoice.code,
      unit: { ...invoice.unit, residents }, unitId: invoice.unitId, amount: unitPrice.mul(quantity),
      month: chargeMonth(description, invoice.issueDate),
      dueDate: invoice.dueDate, createdAt: invoice.createdAt, status: invoice.status,
      ...(parking ? { date: invoice.issueDate, type: "Invoice", unitNumber: invoice.unit?.unitNumber } : late ? { invoice } : { type: name ? { name } : null }),
    });
  }
  return rows;
}
