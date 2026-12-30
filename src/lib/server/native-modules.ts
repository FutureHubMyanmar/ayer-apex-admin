import {ordinaryUtilities} from "./utility-module-partition";
import {canCreateInvoice} from "@/lib/invoice-permissions";
import { readableCharts } from "@/lib/configured-modules";
import { registerCustomFields } from "@/lib/server/register-custom-fields";
import { customFieldLabels } from "@/lib/custom-field-labels";
import type { Session } from "next-auth";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nativeColumns, nativeId, nativeSources } from "@/lib/native-modules";
import {
  allowedModuleAction,
  moduleDefinition,
  parseModuleValues,
  type ModuleActor,
  type ModuleDefinition,
  type ModuleValues,
} from "@/lib/configured-modules";
import { getResource, assertCan } from "./crud";
import { assertPageAction } from "./page-action-access";
import { HttpError } from "./session";
import { nextCode } from "./codes";
import { appDayjs } from "@/lib/date-time";
import { d } from "./format";
import type { Row } from "./resources/types";
import { actionKey, decisionAction } from "../page-actions";

type Client = Prisma.TransactionClient;
type Scope = {
  resource: string;
  definition: ModuleDefinition;
  actor: ModuleActor;
  session: Session;
};
export async function nativeScope(
  resource: string,
  session: Session | undefined,
  db: Client = prisma,
): Promise<Scope | null> {
  if (!Object.hasOwn(nativeSources, resource)) return null;
  const config = await db.configuredModule.findUnique({
    where: { id: nativeId(resource) },
    select: { published: true },
  });
  if (!config?.published) return null;
  if (!session?.user.active) throw new HttpError(401, "Unauthorized");
  const definition = moduleDefinition.parse(config.published);
  if (!definition.enabled) throw new HttpError(403, "Module disabled");
  if (session.user.hiddenSidebar?.includes(nativeSources[resource].path))
    throw new HttpError(403, "Page access denied");
  assertCan(getResource(resource), session, "read");
  const user = await db.user.findFirst({
    where: {
      id: session.user.id,
      status: "Active",
      role: { status: "Active" },
    },
    select: { roleId: true, staff: { select: { department: true } } },
  });
  if (!user) throw new HttpError(403, "An active role is required");
  return {
    resource,
    definition,
    actor: {
      id: session.user.id,
      roleId: user.roleId,
      department: user.staff?.department ?? null,
    },
    session,
  };
}
const metaId = (resource: string, id: string) => nativeId(resource) + ":" + id;
function nativeTable(db: Client, resource: string) {
  const model = getResource(resource).model;
  return (
    db as unknown as Record<
      string,
      {
        findMany(args: object): Promise<Row[]>;
        findFirst(args: object): Promise<Row | null>;
        create(args: object): Promise<Row>;
        update(args: object): Promise<Row>;
        delete(args: object): Promise<Row>;
      }
    >
  )[model];
}
function nativeRelations(resource:string) {
  if(resource==="invoices") return {include:{items:{select:{description:true,quantity:true,unitPrice:true,sourceKey:true},orderBy:{id:"asc"}}}};
  if(resource==="work-orders") return {include:{assignees:{select:{staffId:true},orderBy:{staffId:"asc"}}}};
  return {};
}
function currentRow(
  scope: Pick<Scope, "resource" | "definition">,
  record: Row,
  meta?: Row | null,
) {
  const values: ModuleValues = { ...(meta?.values as ModuleValues) };
  for (const field of nativeColumns(scope.resource)) {
    let value = record[field.name];
    if(field.name==="items" && Array.isArray(value)) value=value.map(({description,quantity,unitPrice,sourceKey})=>({description,quantity,unitPrice:Number(unitPrice),...(sourceKey && {sourceKey})}));
    if(field.name==="staffIds" && record.assignees) value=record.assignees.map((a:{staffId:string})=>a.staffId);
    if (value != null)
      values[field.key] =
        field.storage === "json"
          ? JSON.stringify(value)
          : field.input === "datetime"
            ? appDayjs(value).format("YYYY-MM-DDTHH:mm")
            : field.type === "date"
              ? d(value)
              : field.type === "number"
                ? Number(value)
                : String(value);
  }
  return {
    ownerId: String(meta?.ownerId ?? ""),
    department: meta?.department ?? null,
    state: String(
      record.status ?? meta?.state ?? scope.definition.initialState,
    ),
    values,
  };
}
function fieldsFor({ definition, actor, resource: scopeResource }: Scope) {
  const columns = nativeColumns(scopeResource);
  return definition.fields
    .filter(
      (f) => !f.readRoles.length || f.readRoles.includes(actor.roleId ?? ""),
    )
    .map((f) => ({
      key: f.key,
      label: f.label,
      type: f.type,
      input: columns.find((c) => c.key === f.key)?.input,
      relation: columns.find((c) => c.key === f.key)?.relation,
      required: f.required,
      options: f.options,
      writable: !columns.find(c=>c.key===f.key)?.computed && (!f.writeRoles.length || f.writeRoles.includes(actor.roleId ?? "")),
    }));
}
function nativeAllowed(
  scope: Scope,
  action: string,
  row: ReturnType<typeof currentRow>,
) {
  return allowedModuleAction(scope.definition, scope.actor, action, row);
}
function baseWhere(scope: Scope) {
  const def = getResource(scope.resource);
  return { AND: [scope.resource==="utility-bills"? ordinaryUtilities():def.where ?? {}, def.whereForSession?.(scope.session) ?? {}] };
}
function permittedPage(
  scope: Scope,
  action: "create" | "edit" | "export" | "approve" | "reject" | "delete",
) {
  try {
    if (action !== "export")
      assertCan(
        getResource(scope.resource),
        scope.session,
        action === "delete" ? "delete" : "write",
      );
    assertPageAction(scope.session, scope.resource, action);
    return true;
  } catch (err) {
    if (err instanceof HttpError) return false;
    throw err;
  }
}
export async function nativeScreen(
  scope: Scope,
  exporting = false,
  id?: string,
) {
  const { actor, definition, resource } = scope;
  const grants = definition.grants.filter((g) => g.roleId === actor.roleId);
  const canView = grants.some((g) => g.action === "view");
  const canCreate =
    (resource!=="invoices" || canCreateInvoice(scope.session.user)) && grants.some((g) => g.action === "create") && permittedPage(scope, "create");
  const canExport =
    canView &&
    grants.some((g) => g.action === "export") &&
    permittedPage(scope, "export");
  if ((!canView && !canCreate) || (exporting && !canExport))
    throw new HttpError(403, "Module access denied");
  const fields = fieldsFor(scope);
  const records = canView
    ? await nativeTable(prisma, resource).findMany({
        where: { ...baseWhere(scope), id },
        ...nativeRelations(resource),
        orderBy: { createdAt: "desc" },
      })
    : [];
  const meta = records.length
    ? await prisma.configuredRecord.findMany({
        where: {
          moduleId: nativeId(resource),
          ...(id && { id: metaId(resource, id) }),
        },
      })
    : [];
  const byId = new Map(meta.map((r) => [r.id, r]));
  const rows = records.flatMap((record) => {
    const metadata = byId.get(metaId(resource, record.id));
    const row = currentRow(scope, record, metadata);
    if (
      !nativeAllowed(scope, "view", row) ||
      (exporting && !nativeAllowed(scope, "export", row))
    )
      return [];
    const values = Object.fromEntries(
      fields
        .filter((f) => Object.hasOwn(row.values, f.key))
        .map((f) => [f.key, row.values[f.key]]),
    );
    return [
      {
        id: String(record.id),
        code: String(record.code),
        version: metadata?.version ?? 0,
        state: row.state,
        wasApproved: record.wasApproved as boolean | undefined,
        values,
        canDelete:
          permittedPage(scope, "delete") && nativeAllowed(scope, "delete", row),
        canEdit:
          permittedPage(scope, "edit") && nativeAllowed(scope, "edit", row),
        actions: definition.workflows
          .filter(
            (w) =>
              w.from === row.state &&
              nativeAllowed(scope, w.key, row) &&
              permittedPage(scope, "edit") &&
              (!(w.key === "approve" || w.key === "reject") ||
                permittedPage(scope, w.key)),
          )
          .map(({ key, label }) => ({ key, label })),
      },
    ];
  });
  return {
    name: definition.name,
    layout: definition.layout,
    charts: readableCharts(definition.charts, fields),
    initialState: definition.initialState,
    canCreate,
    canView,
    canExport,
    fields,
    rows,
  };
}
export type NativeMutation =
  | { operation: "create"; values: Record<string, unknown> }
  | {
      operation: "edit";
      id: string;
      version?: number;
      values: Record<string, unknown>;
      partial?: boolean;
    }
  | { operation: "transition"; id: string; version: number; action: string }
  | { operation: "delete"; id: string; version?: number };

export async function mutateNative(
  resource: string,
  session: Session,
  input: NativeMutation,
) {
  const def = getResource(resource);
  if(resource==="invoices" && input.operation==="create" && !canCreateInvoice(session.user)) throw new HttpError(403,"Invoice creation denied");
  assertCan(def, session, input.operation === "delete" ? "delete" : "write");
  const action =
    input.operation === "transition" ? input.action : input.operation;
  assertPageAction(
    session,
    resource,
    input.operation === "transition" ? "edit" : input.operation,
  );
  if (action === "approve" || action === "reject")
    assertPageAction(session, resource, action);
  const result = await prisma
    .$transaction(
      async (tx) => {
        const scope = await nativeScope(resource, session, tx);
        if (!scope) throw new HttpError(409, "Module configuration changed");
        const table = nativeTable(tx, resource);
        const previous =
          input.operation === "create"
            ? null
            : await table.findFirst({
                where: { ...baseWhere(scope), id: input.id },
                ...nativeRelations(resource),
              });
        if (input.operation !== "create" && !previous)
          throw new HttpError(404, "Record unavailable");
        const metadata =
          previous &&
          (await tx.configuredRecord.findUnique({
            where: { id: metaId(resource, previous.id) },
          }));
        const prior = previous
          ? currentRow(scope, previous, metadata)
          : {
              values: {},
              ownerId: scope.actor.id,
              department: scope.actor.department,
              state: scope.definition.initialState,
            };
        if (
          previous &&
          (!nativeAllowed(scope, "view", prior) ||
            !nativeAllowed(scope, action, prior))
        )
          throw new HttpError(403, "Record access denied");
        if (
          input.operation !== "create" &&
          input.version !== undefined &&
          input.version !== (metadata?.version ?? 0)
        )
          throw new HttpError(409, "Record changed. Refresh and retry.");
        if (input.operation === "delete") {
          await table.delete({ where: { id: input.id } });
          if (metadata)
            await tx.configuredRecord.delete({ where: { id: metadata.id } });
          await def.afterWrite?.(tx, null, previous!);
          return { record: null, previous };
        }
        let values: ModuleValues;
        let state = prior.state;
        let notify = false;
        if (input.operation === "transition") {
          const step = scope.definition.workflows.find(
            (w) => w.key === input.action && w.from === state,
          );
          if (!step) throw new HttpError(409, "Transition unavailable");
          if (
            resource === "units" &&
            step.to === "Reserved" &&
            (prior.state !== "Available" ||
              (await tx.resident.count({
                where: { unitId: input.id, status: "Active" },
              })))
          )
            throw new HttpError(409, "This unit is no longer available.");
          values = { ...prior.values };
          state = step.to;
          notify = !!step.notifyCreator;
          if (step.updateField && step.updateValue !== undefined)
            values[step.updateField] = step.updateValue;
        } else {
          const writable = new Set(
            fieldsFor(scope)
              .filter((f) => f.writable)
              .map((f) => f.key),
          );
          if (Object.keys(input.values).some((k) => !writable.has(k)))
            throw new HttpError(403, "Field is read-only");
          const retained = Object.fromEntries(
            Object.entries(prior.values).filter(
              ([k]) =>
                !writable.has(k) ||
                (input.operation === "edit" && input.partial),
            ),
          );
          const merged = { ...retained, ...input.values };
          for (const [k, v] of Object.entries(merged))
            if (v === null || v === "") delete merged[k];
          values = parseModuleValues(scope.definition, merged);
          if (!nativeAllowed(scope, action, { ...prior, values }))
            throw new HttpError(403, "Values outside allowed scope");
        }
        if (def.schema.shape.customFields && input.operation !== "transition" && input.values["custom-fields"]) {
          let labels: unknown;
          try { labels = JSON.parse(String(input.values["custom-fields"])); }
          catch { throw new HttpError(400, "Invalid custom field list"); }
          await registerCustomFields(tx, customFieldLabels.parse(labels), session);
        }
        const columns = nativeColumns(resource);
        const data: Row = {};
        if (def.schema.shape.status && (!previous || state !== prior.state))
          data.status = state;
        const decision = decisionAction(resource, data, previous ? prior.state : undefined);
        if (decision) assertPageAction(session, resource, decision);
        for (const c of columns) {
          if (c.computed || values[c.key] === prior.values[c.key]) continue;
          const value = values[c.key];
          if (value === undefined)
            data[c.name] = def.schema.shape[c.name].parse(undefined);
          else if (c.storage === "json") {
            try {
              data[c.name] = JSON.parse(String(value));
            } catch {
              throw new HttpError(400, "Invalid JSON for " + c.label);
            }
          } else
            data[c.name] = c.storage === "boolean" ? value === "true" : value;
        }
        if(resource==="maintenance-requests" && input.operation==="transition" && input.action==="approve") data.approve=true;
        const validated = previous
          ? def.schema.partial().parse(data)
          : def.schema.parse(data);
        if(!previous && def.stampUser) validated[def.stampUser]=session.user.name ?? "System";
        const payload = def.toData
          ? await def.toData(validated, tx, previous ?? undefined,session)
          : validated;
        const record = previous
          ? await table.update({ where: { id: previous.id }, data: payload,...nativeRelations(resource) })
          : await table.create({
              ...nativeRelations(resource),data: {
                ...payload,
                ...def.defaults,
                code: await nextCode(tx, def.prefix),
              },
            });
        const actual = currentRow(scope, record, {
          ownerId: prior.ownerId,
          department: prior.department,
          values,
        });
        if (
          input.operation !== "transition" &&
          !nativeAllowed(scope, action, actual)
        )
          throw new HttpError(403, "Stored values outside allowed scope");
        await def.afterWrite?.(tx, record, previous ?? undefined);
        const extras = Object.fromEntries(
          Object.entries(values).filter(
            ([k]) => !columns.some((c) => c.key === k),
          ),
        );
        await tx.configuredRecord.upsert({
          where: { id: metaId(resource, record.id) },
          create: {
            id: metaId(resource, record.id),
            moduleId: nativeId(resource),
            ownerId: prior.ownerId,
            department: prior.department,
            state,
            values: extras,
          },
          update: { state, values: extras, version: { increment: 1 } },
        });
        if (
          notify &&
          prior.ownerId &&
          (await tx.user.count({
            where: { id: prior.ownerId, status: "Active" },
          }))
        )
          await tx.notification.create({
            data: {
              code: await nextCode(tx, "NTF"),
              userId: prior.ownerId,
              type: "MODULE_WORKFLOW",
              title: scope.definition.name,
              message: state,
            },
          });
        return { record, previous };
      },
      { isolationLevel: "Serializable" },
    )
    .catch((err: unknown) => {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2034"
      )
        throw new HttpError(409, "Record changed. Refresh and retry.");
      throw err;
    });
  if (result.record) await def.afterSave?.(result.record, result.previous);
  return String((result.record ?? result.previous)!.id);
}
export type NativeScreenRow = Awaited<
  ReturnType<typeof nativeScreen>
>["rows"][number];
export function legacyNativeRow(resource: string, row: NativeScreenRow) {
  const raw: Row = { id: row.id, code: row.code, status: row.state };
  const columns = new Map(nativeColumns(resource).map((c) => [c.key, c]));
  for (const [key, value] of Object.entries(row.values)) {
    const col = columns.get(key);
    raw[col?.name ?? key] =
      col?.storage === "json"
        ? JSON.parse(String(value))
        : col?.storage === "boolean"
          ? value === "true"
          : value;
  }
  const detailFields: Row = { ...raw, wasApproved: row.wasApproved };
  return { ...raw, id: row.id, _raw: detailFields };
}
export async function legacyNativeWrite(
  scope: Scope,
  body: unknown,
  id?: string,
) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new HttpError(400, "Expected a record");
  const values: Record<string, unknown> = {};
  const columns = nativeColumns(scope.resource);
  let current = scope.definition.initialState;
  let version: number | undefined;
  if (id) {
    const row = (await nativeScreen(scope, false, id)).rows[0];
    if (!row) throw new HttpError(404, "Record unavailable");
    current = row.state;
    version = row.version;
  }
  for (const [name, value] of Object.entries(body)) {
    if (name === "status") {
      if (value !== current)
        throw new HttpError(
          409,
          "Use a configured workflow action to change state",
        );
    } else {
      const col = columns.find((c) => c.name === name);
      values[col?.key ?? name] =
        value == null
          ? value
          : col?.storage === "json"
            ? JSON.stringify(value)
            : col?.storage === "boolean"
              ? String(value)
              : value;
    }
  }
  const savedId = await mutateNative(
    scope.resource,
    scope.session,
    id
      ? { operation: "edit", id, version, values, partial: true }
      : { operation: "create", values },
  );
  const result = await nativeScreen(scope, false, savedId);
  const row = result.rows[0];
  return row
    ? legacyNativeRow(scope.resource, row)
    : { id: savedId, code: "", _raw: {} };
}

// Apply module policy to rows already constrained by the authenticated resident's endpoint.
export async function residentModuleRows<T extends Row>(
  resource: string,
  resident: { id: string; roleId: string | null; department?:string | null },
  rows: T[],
  requiredFields: string[],
  db: Client = prisma,
): Promise<T[]> {
  if (!rows.length) return [];
  const config = await db.configuredModule.findUnique({
    where: { id: nativeId(resource) },
    select: { published: true },
  });
  if (!config?.published) return rows;
  const definition = moduleDefinition.parse(config.published);
  const role =
    resident.roleId &&
    (await db.role.findFirst({
      where: { id: resident.roleId, status: "Active" },
      select: { id: true, hiddenSidebar: true },
    }));
  if (
    !role ||
    role.hiddenSidebar.includes(nativeSources[resource].path) ||
    !definition.enabled
  )
    return [];
  if (
    !requiredFields.every((key) =>
      definition.fields.some(
        (f) =>
          f.key === key &&
          (!f.readRoles.length || f.readRoles.includes(role.id)),
      ),
    )
  )
    return [];
  const actor = { id: resident.id, roleId: role.id, department: resident.department ?? null };
  const metadata = await db.configuredRecord.findMany({
    where: {
      moduleId: nativeId(resource),
      id: { in: rows.map((r) => metaId(resource, r.id)) },
    },
  });
  const byId = new Map(metadata.map((m) => [m.id, m]));
  return rows.filter((row) =>
    allowedModuleAction(
      definition,
      actor,
      "view",
      currentRow(
        { resource, definition },
        row,
        byId.get(metaId(resource, row.id)),
      ),
    ),
  );
}

// Filter the source query before counting, paginating or summing report data.
export async function reportModuleWhere(
  resource: string,
  session: Session,
  fields: string[],
  exporting = false,
) {
  const scope = await nativeScope(resource, session);
  if (!scope) return {};
  const readable = new Set(fieldsFor(scope).map(field => field.key));
  if (!fields.every(key => readable.has(key)))
    throw new HttpError(403, "Report source fields are restricted");
  const grants = scope.definition.grants.filter(grant => grant.roleId === scope.actor.roleId);
  const requiredActions = exporting ? ["view", "export"] : ["view"];
  if (!requiredActions.every(action => grants.some(grant => grant.action === action)) ||
    (exporting && !permittedPage(scope,"export")))
    throw new HttpError(403, "Report source access denied");
  const def = getResource(resource);
  if (resource!=="utility-bills" && !def.where && !def.whereForSession &&
    requiredActions.every(action => grants.some(grant => grant.action === action && grant.scope === "all")))
    return {};
  const visible = await nativeScreen(scope, exporting);
  return { id: { in: visible.rows.map(row => row.id) } };
}

export async function assertNativeEdit(
  db: Client,
  resource: string,
  session: Session,
  id: string,
  changes: ModuleValues,
) {
  const scope = await nativeScope(resource, session, db);
  if (!scope) return;
  assertCan(getResource(resource), session, "write");
  assertPageAction(session, resource, "edit");
  const writable = fieldsFor(scope)
    .filter((f) => f.writable)
    .map((f) => f.key);
  if (Object.keys(changes).some((k) => !writable.includes(k)))
    throw new HttpError(403, "Field is read-only");
  const record = await nativeTable(db, resource).findFirst({
    where: { ...baseWhere(scope), id },
  });
  if (!record) throw new HttpError(404, "Record unavailable");
  const metadata = await db.configuredRecord.findUnique({
    where: { id: metaId(resource, id) },
  });
  const row = currentRow(scope, record, metadata);
  if (
    !nativeAllowed(scope, "view", row) ||
    !nativeAllowed(scope, "edit", row) ||
    !nativeAllowed(scope, "edit", {
      ...row,
      values: { ...row.values, ...changes },
    })
  )
    throw new HttpError(403, "Record access denied");
  await db.configuredRecord.upsert({
    where: { id: metaId(resource, id) },
    create: {
      id: metaId(resource, id),
      moduleId: nativeId(resource),
      ownerId: "",
      state: row.state,
      values: {},
    },
    update: { version: { increment: 1 } },
  });
}

// Intersect the configured view with the endpoint's own assignment or unit predicate before pagination.
export async function mobileModuleWhere(resource:string,actor:{id:string;roleId:string|null;department?:string|null},db:Client=prisma,requiredFields=nativeColumns(resource).map(f=>f.key)) {
  const config=await db.configuredModule.findUnique({where:{id:nativeId(resource)},select:{published:true}});
  if(!config?.published) return undefined;
  const records=await nativeTable(db,resource).findMany({...nativeRelations(resource),where:resource==="utility-bills"?ordinaryUtilities():getResource(resource).where});
  const rows=await residentModuleRows(resource,actor,records,requiredFields,db);
  return {in:rows.map(row=>String(row.id))};
}

export async function mobileDomainWrite(db:Client,resource:string,actor:ModuleActor,record:Row,operation:"create"|"edit"|"transition",fields:string[],target?:string,action?:string){
  const config=await db.configuredModule.findUnique({where:{id:nativeId(resource)},select:{published:true}});
  if(!config?.published) return {};
  const definition=moduleDefinition.parse(config.published);
  const role=actor.roleId && await db.role.findFirst({where:{id:actor.roleId,status:"Active"}});
  if(!definition.enabled || !role || role.hiddenSidebar.includes(nativeSources[resource].path))
    throw new HttpError(403,"Mobile module access denied");
  const pageAction=operation==="create"?"create":"edit";
  const decision=decisionAction(resource,{status:target??record.status,approve:action==="approve"},operation==="create"?undefined:record.status);
  if(role.hiddenSidebar.includes(actionKey(resource,pageAction)) || (decision && role.hiddenSidebar.includes(actionKey(resource,decision)))) throw new HttpError(403,"Page action denied");
  const metadataId=metaId(resource,record.id);
  const metadata=await db.configuredRecord.findUnique({where:{id:metadataId}});
  const row=currentRow({resource,definition},record,metadata);
  if(operation==="create"){
    row.ownerId=actor.id;row.department=actor.department;
    if(row.state!==definition.initialState) throw new HttpError(409,"Configured initial state differs from the mobile operation");
    parseModuleValues(definition,row.values);
  } else if(!allowedModuleAction(definition,actor,"view",row)) throw new HttpError(403,"Record access denied");
  const writable=new Set(definition.fields.filter(f=>(!f.readRoles.length||f.readRoles.includes(role.id))&&(!f.writeRoles.length||f.writeRoles.includes(role.id))).map(f=>f.key));
  if(fields.some(f=>!writable.has(f))) throw new HttpError(403,"Field is read-only");
  const steps=operation==="transition"?definition.workflows.filter(w=>w.from===row.state && w.to===target && (!action||w.key===action) && allowedModuleAction(definition,actor,w.key,row)):[];
  if(operation==="transition" ? steps.length!==1 : !allowedModuleAction(definition,actor,operation,row))
    throw new HttpError(403,"Mobile action is unavailable for this role and record");
  const step=steps[0];
  const extras={...(metadata?.values as ModuleValues)};
  const patch:Row={};
  if(step?.updateField && step.updateValue!==undefined){
    const col=nativeColumns(resource).find(c=>c.key===step.updateField);
    if(col){
      const raw=col.storage==="json"?JSON.parse(String(step.updateValue)):col.storage==="boolean"?step.updateValue==="true":step.updateValue;
      patch[col.name]=getResource(resource).schema.shape[col.name].parse(raw);
    } else extras[step.updateField]=step.updateValue;
  }
  await db.configuredRecord.upsert({where:{id:metadataId},create:{id:metadataId,moduleId:nativeId(resource),ownerId:row.ownerId,department:row.department,state:target??row.state,values:extras},update:{values:extras,state:target??row.state,version:{increment:1}}});
  if(step?.notifyCreator && row.ownerId && await db.user.count({where:{id:row.ownerId,status:"Active"}})) await db.notification.create({data:{code:await nextCode(db,"NTF"),userId:row.ownerId,type:"MODULE_WORKFLOW",title:definition.name,message:step.to}});
  return patch;
}

export const billFamilies=["utility-bills","internet-bills","entertainment-bills"] as const;
export async function utilityReportIds(session:Session,exporting=false) {
  const filters=await Promise.all(billFamilies.map(key=>reportModuleWhere(key,session,["amount","due-date","month"],exporting)));
  if(filters.every(filter=>!filter.id)) return undefined;
  const sets=await Promise.all(filters.map((filter,index)=>prisma.utilityBill.findMany({where:{AND:[index===0?ordinaryUtilities():getResource(billFamilies[index]).where ?? {},filter]},select:{id:true}})));
  return sets.flat().map(row=>row.id);
}
export async function visibleMobileUtilities<T extends Row>(actor:{id:string;roleId:string|null},bills:T[],db:Client=prisma) {
  const grouped=await Promise.all(billFamilies.map((key,i)=>residentModuleRows(key,actor,bills.filter(b=>{
    const type=String(b.type?.name ?? "").toLowerCase();
    return i===0?!["internet","entertainment"].includes(type):key===type+"-bills";
  }),i===0?["amount","month","due-date","reading","type-id"]:["amount","month","due-date"],db)));
  return grouped.flat();
}

// Legacy mobile cards use derived labels; keep their field projection alongside the authorized custom values.
export async function mobileRecordViews(resource:string, actor:ModuleActor, rows:Row[]){
  const stored=await prisma.configuredModule.findUnique({where:{id:nativeId(resource)},select:{published:true}});
  if(!stored?.published)return null;
  const definition=moduleDefinition.parse(stored.published);
  const fields=definition.fields.filter(f=>!f.readRoles.length || f.readRoles.includes(actor.roleId??""));
  const readable=new Set(fields.map(f=>f.key));
  const metadata=await prisma.configuredRecord.findMany({where:{moduleId:nativeId(resource),id:{in:rows.map(r=>metaId(resource,r.id))}}});
  const byId=new Map(metadata.map(m=>[m.id,m]));
  const values=new Map<string,ModuleValues>();
  for(const record of rows){
    const row=currentRow({definition,resource},record,byId.get(metaId(resource,record.id)));
    if(allowedModuleAction(definition,actor,"view",row))values.set(record.id,Object.fromEntries(Object.entries(row.values).filter(([k])=>readable.has(k))));
  }
  return {readable,values};
}
