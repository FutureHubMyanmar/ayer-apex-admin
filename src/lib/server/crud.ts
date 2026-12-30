import {effectiveUtilityResource} from "./utility-module-partition";
import { registerCustomFields } from "@/lib/server/register-custom-fields";
import { legacyNativeRow, legacyNativeWrite, mutateNative, nativeScope, nativeScreen } from "./native-modules";
import { decisionAction } from "../page-actions";
import { assertPageAction } from "./page-action-access";
import type { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { createVipVisit, lockVip } from "./vip-visit";
import { notifyVipStatus } from "./vip-notifications";
import { nextCode } from "@/lib/server/codes";
import { toRaw, type FormatCtx } from "@/lib/server/format";
import { HttpError, MANAGER_ROLES } from "@/lib/server/session";
import { resources, type ResourceDef } from "@/lib/server/resources";
import type { Row, Tx } from "@/lib/server/resources/types";

const delegate = (client: Tx | typeof prisma, def: ResourceDef) => (client as any)[def.model];

export function getResource(name: string) {
  const def = resources[name];
  if (!Object.hasOwn(resources, name)) throw new HttpError(404, `Unknown resource "${name}"`);
  return def;
}

export function assertCan(def: ResourceDef, session: Session, op: "read" | "write" | "delete") {
  const role = session.user.role ?? "";
  if (def.permission && (!session.user.active || !session.user.permissions?.includes(def.permission))) throw new HttpError(403, "You do not have permission to access this resource");
  if (op === "read") {
    if (def.readRoles && !def.readRoles.includes(role)) throw new HttpError(403, "You do not have permission to read this resource");
    return;
  }
  if (op === "write" && def.readOnly) throw new HttpError(405, "This resource is read-only");
  const allowed = op === "delete" ? def.deleteRoles ?? MANAGER_ROLES : def.writeRoles;
  if (allowed && !allowed.includes(role)) throw new HttpError(403, "You do not have permission to perform this action");
}

export async function getFormatCtx(): Promise<FormatCtx> {
  const setting = await prisma.setting.findUnique({ where: { key: "currency-tax" }, select: { value: true } });
  const v = (setting?.value ?? {}) as Record<string, any>;
  return { symbol: v.currencySymbol || "$", position: v.symbolPosition === "after" ? "after" : "before" };
}

export function serializeRow(def: ResourceDef, record: Row, ctx: FormatCtx) {
  const raw = toRaw(record);
  if (def.model === "staff" && record.user) raw.roleId = record.user.roleId;
  for (const k of def.hidden ?? []) delete raw[k];
  return { id: record.id as string, ...def.serialize(record, ctx), _raw: raw } as Row & { id: string; _raw: Row };
}

/** Builds an equality filter from query params, allowing only fields the resource accepts as input. */
function filterFromParams(def: ResourceDef, params: URLSearchParams) {
  const allowed = new Set([...Object.keys(def.schema.shape), "status", "code"]);
  // Technician assignments are read-only on requests but filterable in technician details.
  if (def.model === "maintenanceRequest") allowed.add("technicianId");
  const where: Row = {};
  params.forEach((value, key) => {
    if (allowed.has(key) && value !== "") where[key] = value;
  });
  return where;
}

export async function pendingCount(def: ResourceDef, session: Session): Promise<number> {
  def=await effectiveUtilityResource(def);
  try {
    assertCan(def, session, "read");
    const scope = await nativeScope(actionResource(def), session);
    if (scope) return (await nativeScreen(scope)).rows.filter(row => row.state === "Pending").length;
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) return 0;
    throw error;
  }
  return delegate(prisma, def).count({ where: { status: "Pending", ...def.where, ...def.whereForSession?.(session) } });
}

// Use a stable tie-breaker when multiple rows are created together.
export function newestFirst(model: string) {
  const field = model === "accessLog" ? "timestamp" : "createdAt";
  return [{ [field]: "desc" }, { id: "desc" }];
}

// Preserve the admin detail/form contract without creating a maintenance record.
function vipInclude(def: ResourceDef, session?: Session) {
  const fields = session && def.includeForSession ? def.includeForSession(session) : def.include;
  return {
    workOrders: fields?.workOrders, unit: fields?.unit,
    visitorImage: { select: { fileName: true } }, vipIdentity: { select: { displayName: true } },
  } as const;
}

function vipRow(row: Row) {
  return { ...row, category: "VIP-Visitor", date: row.registeredAt,
    vipVisitor: { host: row.host, registeredAt: row.registeredAt } };
}

export async function listRecords(def: ResourceDef, params: URLSearchParams, session?: Session) {
  def=await effectiveUtilityResource(def);
  if (def.permission) {
    if (!session) throw new HttpError(401, "Unauthorized");
    assertCan(def, session, "read");
  }
  const configured=await nativeScope(actionResource(def),session);
  if(configured) {
    const result=await nativeScreen(configured);
    const filters=filterFromParams(def,params);
    const rows=result.rows.map(row=>legacyNativeRow(configured.resource,row)).filter(row=>
      Object.entries(filters).every(([k,v])=>row._raw[k]===v)).slice(0,Math.min(Math.max(0,Number(params.get("take")) || 5000),5000));
    return params.get("options") ? rows.map(r=>({value:r.id,label:r._raw.name ?? r._raw.title ?? r._raw.code})) : rows;
  }
  const filters = filterFromParams(def, params);
  const vipList = def.model === "maintenanceRequest" && filters.category === "VIP-Visitor";
  if (vipList) {
    const { status, code, unitId, priority, description } = filters;
    const visits = await prisma.vipVisitor.findMany({
      where: { status, code, unitId, priority, description, ...(session && def.whereForSession?.(session)) },
      include: vipInclude(def, session) as Prisma.VipVisitorInclude,
      orderBy: [{ registeredAt: "desc" }, { id: "desc" }], take: Math.min(Number(params.get("take")) || 5000, 5000),
    });
    if (params.get("options")) return visits.map(v => ({ value: v.id, label: v.code }));
    const ctx = await getFormatCtx();
    return visits.map(v => serializeRow(def, vipRow(v), ctx));
  }
  if (def.model === "workOrder" && filters.requestId) {
    filters.AND = [{ OR: [{ requestId: filters.requestId }, { vipId: filters.requestId }] }];
    delete filters.requestId;
  }
  const recordsQuery = delegate(prisma, def).findMany({
    where: { AND: [filters, def.where ?? {}, (session && def.whereForSession?.(session)) ?? {}] },
    include: session && def.includeForSession ? def.includeForSession(session) : def.include,
    orderBy: params.get("options") ? def.orderBy ?? { createdAt: "desc" } : newestFirst(def.model),
    take: Math.min(Number(params.get("take")) || 5000, 5000),
  });
  if (params.get("options")) {
    const records = await recordsQuery;
    return records.map((r: Row) => ({ value: r.id, label: def.label(r) }));
  }
  const [records, ctx] = await Promise.all([recordsQuery, getFormatCtx()]);
  return records.map((r: Row) => serializeRow(def, r, ctx));
}

export async function getRecord(def: ResourceDef, id: string, session?: Session) {
  def=await effectiveUtilityResource(def);
  if (def.permission) {
    if (!session) throw new HttpError(401, "Unauthorized");
    assertCan(def, session, "read");
  }
  const configured=await nativeScope(actionResource(def),session);
  if(configured) {
    const row=(await nativeScreen(configured,false,id)).rows[0];
    if(!row) throw new HttpError(404,"Record unavailable");
    return legacyNativeRow(configured.resource,row) as Row & {id:string;_raw:Row};
  }
  const record = await delegate(prisma, def).findFirst({ where: { id, ...def.where, ...(session && def.whereForSession?.(session)) }, include: session && def.includeForSession ? def.includeForSession(session) : def.include });
  if (!record && def.model === "maintenanceRequest") {
    const visit = await prisma.vipVisitor.findFirst({
      where: { id, ...session && def.whereForSession?.(session) },
      include: vipInclude(def, session) as Prisma.VipVisitorInclude,
    });
    if (visit) return serializeRow(def, vipRow(visit), await getFormatCtx());
  }
  if (!record) throw new HttpError(404, "Record not found");
  return serializeRow(def, record, await getFormatCtx());
}

function actionResource(def: ResourceDef) {
  if(def.model==="utilityBill" && def.prefix==="UTL") return "utility-bills";
  if (def.model === "unitType") return "unit-types";
  return Object.keys(resources).find(key => resources[key] === def) ?? def.model;
}

export async function createRecord(def: ResourceDef, body: unknown, session: Session) {
  def=await effectiveUtilityResource(def);
  assertCan(def, session, "write");
  if (def.model === "staff") assertCan(getResource("users"), session, "write");
  const configured=await nativeScope(actionResource(def),session);
  if(configured) return await legacyNativeWrite(configured,body) as Row & {id:string;_raw:Row};
  const input: Row = def.schema.parse(body);
  const resource = actionResource(def);
  assertPageAction(session, resource, "create");
  const decision = decisionAction(resource, input);
  if (decision) assertPageAction(session, resource, decision);
  if (def.stampUser) input[def.stampUser] = session.user.name ?? "System";

  if (def.model === "maintenanceRequest" && (input.category === "VIP-Visitor" || input.categories?.[0]?.toLowerCase() === "vip-visitor")) {
    const visit = await prisma.$transaction(async tx => {
      const vip = await createVipVisit(tx, {
        description: input.description, registeredAt: input.date ?? new Date(),
        unitId: input.unitId, priority: input.priority,
      });
      await notifyVipStatus(tx, { requestId: vip.id, code: vip.code, status: vip.status, capturedAt: vip.registeredAt }, session.user.name);
      return vip;
    });
    return getRecord(def, visit.id, session);
  }
  const created = await prisma.$transaction(async (tx) => {
    const data: Row = { ...(def.toData ? await def.toData(input, tx,undefined,session) : input), ...def.defaults };
    if (!def.manualCode) data.code = await nextCode(tx, def.prefix);
    await registerCustomFields(tx, input.customFields, session);
    const created = await delegate(tx, def).create({ data });
    await def.afterWrite?.(tx, created, null);
    return created;
  });
  await def.afterSave?.(created, null);
  return getRecord(def, created.id, session);
}

export async function updateRecord(def: ResourceDef, id: string, body: unknown, session: Session) {
  def=await effectiveUtilityResource(def);
  assertCan(def, session, "write");
  const configured=await nativeScope(actionResource(def),session);
  if(configured) return await legacyNativeWrite(configured,body,id) as Row & {id:string;_raw:Row};
  const input: Row = def.schema.partial().parse(body);
  if (def.model === "staff" && ["email", "mobilePassword", "roleId"].some(key => key in input)) assertCan(getResource("users"), session, "write");

  const resource = actionResource(def);
  const guardUpdate = (prior: Row) => {
    const decision = decisionAction(resource, input, prior.status);
    if (decision) assertPageAction(session, resource, decision);
    if (!decision || Object.keys(input).some(key => !["status", "approve", "declineReason"].includes(key))) {
      assertPageAction(session, resource, "edit");
    }
  };
  if (def.model === "maintenanceRequest" && await prisma.vipVisitor.findFirst({ where: { id, ...def.whereForSession?.(session) } })) {
    await prisma.$transaction(async tx => {
      await lockVip(tx, id);
      const previous = await tx.vipVisitor.findUniqueOrThrow({ where: { id } });
      guardUpdate(previous);
      if (input.approve || input.status === "Declined") {
        throw new HttpError(400, "VIP visits do not use approval decisions");
      }
      const status = input.status === "Done" ? "Completed" : input.status;
      const vip = await tx.vipVisitor.update({ where: { id }, data: {
        status, description: input.description, registeredAt: input.date, unitId: input.unitId, priority: input.priority,
      } });
      if (vip.status !== previous.status) {
        if (["Completed", "Cancelled"].includes(vip.status)) {
          await tx.workOrder.updateMany({ where: { vipId: id, status: { notIn: ["Completed", "Cancelled"] } }, data: { status: vip.status } });
        }
        await notifyVipStatus(tx, { requestId: id, code: vip.code, status: vip.status, host: vip.host, capturedAt: vip.registeredAt }, session.user.name);
      }
    });
    return getRecord(def, id, session);
  }
  const { updated, before } = await prisma.$transaction(async (tx) => {
    const before = await delegate(tx, def).findFirst({ where: { id, ...def.where, ...(def.whereForSession?.(session)) } });
    if (!before) throw new HttpError(404, "Record not found");
    guardUpdate(before);
    await registerCustomFields(tx, input.customFields, session);
    const data = def.toData ? await def.toData(input, tx, before,session) : input;
    const where = def.model === "role" ? { id, updatedAt: before.updatedAt } : { id };
    const updated = await delegate(tx, def).update({ where, data });
    await def.afterWrite?.(tx, updated, before);
    return { updated, before };
  });
  await def.afterSave?.(updated, before);
  return getRecord(def, id, session);
}

export async function deleteRecord(def: ResourceDef, id: string, session: Session) {
  def=await effectiveUtilityResource(def);
  assertCan(def, session, "delete");
  assertPageAction(session, actionResource(def), "delete");
  const configured=await nativeScope(actionResource(def),session);
  if(configured) { await mutateNative(configured.resource,session,{operation:"delete",id}); return {id} as Row; }
  return prisma.$transaction(async (tx) => {
    const before = await delegate(tx, def).findFirst({ where: { id, ...def.where, ...(def.whereForSession?.(session)) } });
    if (!before) throw new HttpError(404, "Record not found");
    if (def.model === "user") await tx.staff.updateMany({ where: { userId: id }, data: { roleId: null, mobilePassword: null } });
    await delegate(tx, def).delete({ where: { id } });
    await def.afterWrite?.(tx, null, before);
    return before as Row;
  });
}
