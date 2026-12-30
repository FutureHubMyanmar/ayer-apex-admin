import {effectiveUtilityResource} from "@/lib/server/utility-module-partition";
import { nativeScope, nativeScreen } from "@/lib/server/native-modules";
import { chargeResources, invoiceListCharges } from "@/lib/server/invoice-list-charges";
import { effectiveStatus } from "@/lib/server/resources/billing";
import { appDayjs } from "@/lib/date-time";
import { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { getResource } from "@/lib/server/crud";
import { dashboardScope, summarizeRecords, summaryPeriod, type SummaryDelegate } from "@/lib/server/dashboard-summary";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function summary(resource: string, session: Session, trend: boolean, period: ReturnType<typeof summaryPeriod>) {
  const def = await effectiveUtilityResource(getResource(resource));
  const configured=await nativeScope(resource,session);
  const where=configured ? {AND:[dashboardScope(def,session),{id:{in:(await nativeScreen(configured)).rows.map(row=>row.id)}}]} : dashboardScope(def,session);
  // Derive only aggregate-capable fields from the installed model, never from URL input.
  const model = Prisma.dmmf.datamodel.models.find(item =>
    item.name.charAt(0).toLowerCase() + item.name.slice(1) === def.model);
  const fields = new Set(model?.fields.map(field => field.name));
  const dateField = fields.has("createdAt") ? "createdAt" : fields.has("timestamp") ? "timestamp" : null;
  if (!dateField) throw new HttpError(404, "This resource has no dashboard summary");
  const delegate = (prisma as unknown as Record<string, SummaryDelegate>)[def.model];
  const result = await summarizeRecords(delegate, {
    where,
    dateField,
    statusField: fields.has("status") ? "status" : undefined,
    activity: dateField === "timestamp" ? "logged" : "created",
    trend,
    period,
  });
  if (!configured && chargeResources.has(resource)) {
    const charges = await invoiceListCharges(prisma, resource, dashboardScope(getResource("invoices"), session));
    const dated = def.model === "utilityBill" || def.model === "maintenanceFee";
    if (dated) {
      const overdue = await delegate.count({ where: { AND: [where, { status: "Unpaid", dueDate: { lt: period.now.startOf("day").toDate() } }] } });
      const unpaid = result.statuses.find(entry => entry.name === "Unpaid");
      if (overdue && unpaid) {
        unpaid.value -= overdue;
        const existing = result.statuses.find(entry => entry.name === "Overdue");
        if (existing) existing.value += overdue;
        else result.statuses.push({ name: "Overdue", value: overdue });
        result.statuses = result.statuses.filter(entry => entry.value > 0);
      }
    }
    for (const charge of charges) {
      const month = appDayjs(charge.createdAt).format("YYYY-MM");
      result.total++;
      if (month === period.start.format("YYYY-MM")) result.thisMonth++;
      const point = result.trend.find(entry => entry.month === month);
      if (point) point.value++;
      const name = dated
        ? effectiveStatus(charge.status, charge.dueDate) : charge.status;
      const status = result.statuses.find(entry => entry.name === name);
      if (status) status.value++;
      else result.statuses.push({ name, value: 1 });
    }
    result.statuses.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  }
  return result;
}

export const GET = handle(async (req: Request, context: { params: Promise<{ resource: string }> }) => {
  const params = await context.params;
  const session = await requireSession();
  const query = new URL(req.url).searchParams;
  const headers = { "Cache-Control": "private, no-store" };
  const resources = [...new Set([params.resource, ...query.getAll("also")])];
  if (resources.length > 12 || resources.some(key => !/^[a-z0-9-]+$/.test(key) || key === "constructor")) {
    throw new HttpError(400, "Invalid dashboard resources");
  }
  const trend = query.get("trend") === "1";
  const period = summaryPeriod();
  if (resources.length === 1) return Response.json(await summary(params.resource, session, trend, period), { headers });
  // A denied card must not suppress the other cards or bypass their access checks.
  const entries = await Promise.all(resources.map(async key => {
    try {
      return [key, { data: await summary(key, session, trend && key === params.resource, period) }];
    } catch (error) {
      if (error instanceof HttpError) return [key, { status: error.status, error: error.message }];
      console.error("Dashboard summary failed", key, error);
      return [key, { status: 500, error: "Summary unavailable" }];
    }
  }));
  return Response.json(Object.fromEntries(entries), { headers });
});
