import { readableCharts } from "@/lib/configured-modules";
import { nativeResource } from "@/lib/native-modules";
import { nativeScreen, nativeScope, mutateNative } from "@/lib/server/native-modules";
import { requireSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { nextCode } from "@/lib/server/codes";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { crossDepartments, allowedModuleAction, parseModuleValues, type ModuleDefinition } from "@/lib/configured-modules";
import { moduleActor, publishedModule, recordRow } from "@/lib/server/configured-modules";
import { handle, HttpError } from "@/lib/server/session";

type Ctx = { params: Promise<{ id: string }> };
function fieldAccess(definition: ModuleDefinition, roleId: string | null) {
  return definition.fields
    .filter((f) => !f.readRoles.length || f.readRoles.includes(roleId ?? ""))
    .map((f) => ({
      key: f.key,
      label: f.label,
      staffAssignee: f.staffAssignee,
      type: f.type,
      required: f.required,
      options: f.options,
      writable: !f.writeRoles.length || f.writeRoles.includes(roleId ?? ""),
    }));
}
function eligibleStaff(department: string): Prisma.UserWhereInput {
  return {status:"Active",role:{name:"Staff",status:"Active"},staff:{is:{status:"Active",department}}};
}

async function validateAssignee(tx: Prisma.TransactionClient, definition: ModuleDefinition, values: Record<string,string|number>, department: string|null, previous?: Record<string,string|number>) {
  for (const field of definition.fields.filter(f=>f.staffAssignee)) {
    const id=values[field.key];
    if (!id || id===previous?.[field.key]) continue;
    if (!department?.trim() || typeof id !== "string" || !await tx.user.count({where:{id,...eligibleStaff(department)}}))
      throw new HttpError(400,"Choose an active staff member in the task department.");
  }
}

export const dynamic = "force-dynamic";
export const GET = handle(async (request: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireSession();
  const resource = nativeResource(params.id);
  if(resource) {
    const scope=await nativeScope(resource,session);
    if (!scope) throw new HttpError(404,"Module not published");
    return Response.json(await nativeScreen(scope,new URL(request.url).searchParams.get("export")==="1"));
  }
  const actor = await moduleActor(session);
  const definition = await publishedModule(params.id);
  const grants = definition.grants.filter((g) => g.roleId === actor.roleId);
  const exporting = new URL(request.url).searchParams.get("export") === "1";
  const canExport = grants.some((g) => g.action === "export");
  if (exporting && !canExport) throw new HttpError(403, "Export denied");
  const view = grants.filter((g) => g.action === "view");
  const canCreate = grants.some((g) => g.action === "create");
  if (!view.length && !canCreate) throw new HttpError(403, "Module access denied");
  const where: Prisma.ConfiguredRecordWhereInput[] = view.map((g) => {
    switch (g.scope) {
      case "all":
        return {};
      case "own":
        return definition.ownerField
          ? { values: { path: [definition.ownerField], equals: actor.id } }
          : { ownerId: actor.id };
      case "cross":
        return definition.departmentField
          ? {
              OR: crossDepartments(g, actor).map((value) => ({
                values: { path: [definition.departmentField!], equals: value },
              })),
            }
          : { department: { in: crossDepartments(g, actor) } };
      case "custom":
        return { AND: g.conditions.map((c) => ({ values: { path: [c.field], equals: c.equals } })) };
    }
  });
  const rows = view.length
    ? await prisma.configuredRecord.findMany({
        where: { moduleId: params.id, ...(view.some((g) => g.scope === "all") ? {} : { OR: where }) },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const fields = fieldAccess(definition, actor.roleId);
  const assignedFields=fields.filter(f=>f.staffAssignee);
  const ids=rows.flatMap(row=>assignedFields.map(f=>recordRow(row).values[f.key]).filter((v):v is string=>typeof v==="string"));
  const assignedNames=ids.length?Object.fromEntries((await prisma.user.findMany({where:{id:{in:[...new Set(ids)]}},select:{id:true,name:true}})).map(u=>[u.id,u.name])):{};
  const canAssign=assignedFields.some(f=>f.writable) && grants.some(g=>["create","edit"].includes(g.action));
  const assignees=canAssign && actor.department?.trim() ? (await prisma.user.findMany({where:eligibleStaff(actor.department),select:{id:true,name:true},orderBy:{name:"asc"}})).map(u=>({value:u.id,label:u.name})) : [];
  return Response.json({
    name: definition.name,
    assignedNames, assignees,
    layout: definition.layout,
    charts: readableCharts(definition.charts,fields),
    fields,
    initialState: definition.initialState,
    canView: view.length > 0,
    canCreate,
    canExport,
    rows: rows
      .filter((row) => !exporting || allowedModuleAction(definition, actor, "export", recordRow(row)))
      .map((row) => {
        const data = recordRow(row);
        const actions = definition.workflows.filter(
          (w) => w.from === row.state && allowedModuleAction(definition, actor, w.key, data),
        );
        return {
          id: row.id,
          version: row.version,
          state: row.state,
          values: Object.fromEntries(
            fields.filter((f) => Object.hasOwn(data.values, f.key)).map((f) => [f.key, data.values[f.key]]),
          ),
          canEdit: allowedModuleAction(definition, actor, "edit", data),
          actions: actions.map(({ key, label }) => ({ key, label })),
        };
      }),
  });
});

export const POST = handle(async (request: Request, context: Ctx) => {
  const params = await context.params;
  const actor = await moduleActor();
  const input = z
    .discriminatedUnion("operation", [
      z.object({ operation: z.literal("delete"), id:z.string(), version:z.number().int().nonnegative() }).strict(),
      z.object({ operation: z.literal("create"), values: z.record(z.unknown()) }).strict(),
      z
        .object({
          operation: z.literal("edit"),
          id: z.string(),
          version: z.number().int(),
          values: z.record(z.unknown()),
        })
        .strict(),
      z
        .object({
          operation: z.literal("transition"),
          id: z.string(),
          version: z.number().int(),
          action: z.string(),
        })
        .strict(),
    ])
    .parse(await request.json());
  const resource = nativeResource(params.id);
  if (resource) {
    const session = await requireSession();
    const id = await mutateNative(resource,session,input);
    await writeAccessLog(session.user.name ?? actor.id,input.operation+" "+resource+" "+id,null);
    return Response.json({saved:true,id});
  }
  if (input.operation === "delete") throw new HttpError(400,"Unsupported operation");
  await prisma.$transaction(
    async (tx) => {
      const definition = await publishedModule(params.id, tx);
      const writable = new Set(
        fieldAccess(definition, actor.roleId)
          .filter((f) => f.writable)
          .map((f) => f.key),
      );
      if (input.operation !== "transition" && Object.keys(input.values).some((k) => !writable.has(k)))
        throw new HttpError(403, "Field is read-only");
      if (input.operation === "create") {
        const values = parseModuleValues(definition, input.values);
        const data = {
          ownerId: actor.id,
          department: actor.department,
          state: definition.initialState,
          values,
        };
        if (!allowedModuleAction(definition, actor, "create", data))
          throw new HttpError(403, "Create denied");
        await validateAssignee(tx,definition,values,actor.department);
        await tx.configuredRecord.create({ data: { moduleId: params.id, ...data } });
        return;
      }
      const stored = await tx.configuredRecord.findFirst({ where: { id: input.id, moduleId: params.id } });
      if (!stored) throw new HttpError(404, "Record unavailable");
      const row = recordRow(stored);
      const action = input.operation === "transition" ? input.action : "edit";
      if (
        !allowedModuleAction(definition, actor, "view", row) ||
        !allowedModuleAction(definition, actor, action, row)
      )
        throw new HttpError(403, "Action denied");
      let change: { values?: typeof row.values; state?: string };
      if (input.operation === "edit") {
        const preserved = Object.fromEntries(Object.entries(row.values).filter(([k]) => !writable.has(k)));
        const values = parseModuleValues(definition, { ...preserved, ...input.values });
        if (!allowedModuleAction(definition, actor, "edit", { ...row, values }))
          throw new HttpError(403, "Edited values are outside your scope");
        await validateAssignee(tx,definition,values,row.department,row.values);
        change = { values };
      } else {
        const step = definition.workflows.find((w) => w.key === action && w.from === row.state);
        if (!step) throw new HttpError(409, "Workflow transition unavailable");
        change = { state: step.to };
        if (step.updateField && step.updateValue !== undefined)
          change.values = { ...row.values, [step.updateField]: step.updateValue };
        if (change.values) await validateAssignee(tx,definition,change.values,row.department,row.values);
        if (step.notifyCreator && (await tx.user.count({ where: { id: row.ownerId, status: "Active" } }))) {
          await tx.notification.create({
            data: {
              code: await nextCode(tx, "NTF"),
              userId: row.ownerId,
              type: "MODULE_WORKFLOW",
              title: definition.name,
              message: step.label + " · " + step.to,
            },
          });
        }
      }
      const updated = await tx.configuredRecord.updateMany({
        where: { id: stored.id, version: input.version },
        data: { ...change, version: { increment: 1 } },
      });
      if (!updated.count) throw new HttpError(409, "Record changed. Refresh and retry.");
    },
    { isolationLevel: "Serializable" },
  );
  return Response.json({ saved: true });
});
