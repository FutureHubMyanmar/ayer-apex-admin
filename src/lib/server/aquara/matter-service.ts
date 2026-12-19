import { Prisma, type AquaraCommandLog, type PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { MatterPairPhase } from "@/lib/aquara-contracts";
import { nextCode } from "@/lib/server/codes";
import { HttpError, requireSession } from "@/lib/server/session";
import { canManageAquara } from "@/lib/aquara-permissions";
import { matterAdapter, type MatterAdapter } from "./matter-adapter";

const text = z.string().trim().min(1).max(120).regex(/^[^\r\n]+$/);
const room = z.string().min(1).nullable().optional();
export const hubSchema = z.object({ name: text, condoUnitId: room }).strict();
export const hubUpdateSchema = hubSchema.partial().extend({
  status: z.enum(["Active", "Inactive"]).optional(),
  assignUnassigned: z.boolean().optional(),
}).strict().refine(input => !input.assignUnassigned || !!input.condoUnitId, "Select a default room first.");
export const pairingSchema = z.object({ setupCode: z.string().trim().min(1).max(255) }).strict();
export const mobileGroupSchema = z.object({
  deviceIds: z.array(z.string().min(1)).min(1).transform(ids => [...new Set(ids)]),
  mobileGroup: text.max(60).nullable(),
  mobileRoom: text.max(60).nullable().optional(),
}).strict();
export const mobileLayoutEditSchema = z.object({
  room: text.max(60).nullable(),
  group: text.max(60).nullable(),
  newName: text.max(60).nullable(),
  count: z.number().int().positive(),
}).strict().refine(input => !!input.room || !!input.group, "Select a room or group.");
export const deviceUpdateSchema = z.object({
  name: text.optional(), icon: z.enum(["lightbulb", "fan", "ac", "curtain", "pump", "lock", "power", "tv", "scene"]).optional(),
  condoUnitId: room, status: z.enum(["Active", "Inactive"]).optional(),
  showOnMobile: z.boolean().optional(),
  cooling16SceneId: z.string().min(1).nullable().optional(),
}).strict();
const commandFields = { deviceId: z.string().min(1), requestId: z.string().trim().min(1).max(128).optional() };
const coolingCommandSchema = z.union([
  z.object({ mode: z.enum(["off", "cool"]) }).strict(),
  z.object({ setpointCelsius: z.number().min(0).max(50).multipleOf(0.01) }).strict(),
]);
export const commandSchema = z.union([
  z.object({ ...commandFields, on: z.boolean() }).strict(),
  z.object({ ...commandFields, cooling: coolingCommandSchema }).strict(),
]);
export const deviceInclude = { condoUnit: { select: { id: true, unitNumber: true } } } as const;
export const exposedAquaraDevice = { sourceName: { not: null } } as const;
export const visibleAquaraDevice = { ...exposedAquaraDevice, status: { not: "Hidden" } } as const;
export const hubInclude = { devices: { where: visibleAquaraDevice, include: deviceInclude, orderBy: { endpointId: "asc" } } } as const;

export function hubUpdateData({ assignUnassigned, ...data }: z.infer<typeof hubUpdateSchema>) {
  // Nested writes scope the assignment to this hub and save both changes atomically.
  if (!assignUnassigned || !data.condoUnitId) return data;
  return {
    ...data,
    devices: { updateMany: {
      where: { ...visibleAquaraDevice, condoUnitId: null },
      data: { condoUnitId: data.condoUnitId },
    } },
  };
}
const activeHubActions = new Set<string>();
export const hubOperationRunning = (id: string) => activeHubActions.has(id);

export async function requireAquaraAdmin() {
  const session = await requireSession();
  if (!canManageAquara(session.user)) throw new HttpError(403, "Aqara setup requires an administrator with Settings permission.");
  return session;
}

export async function createHub(db: PrismaClient, input: z.infer<typeof hubSchema>) {
  return db.$transaction(async tx => tx.aquaraHub.create({
    data: { ...input, code: await nextCode(tx, "HUB") }, include: hubInclude,
  }));
}

async function findHub(db: PrismaClient, id: string) {
  const hub = await db.aquaraHub.findUnique({ where: { id } });
  if (!hub) throw new HttpError(404, "Hub not found");
  return hub;
}

export async function editMobileLayout(db: PrismaClient, hubId: string, { room, group, newName, count }: z.infer<typeof mobileLayoutEditSchema>) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${hubId} FOR UPDATE`;
    const scope = { hubId, ...visibleAquaraDevice };
    const destination = group ? { mobileRoom: room, mobileGroup: newName } : { mobileRoom: newName };
    if (newName && await tx.aquaraDevice.count({ where: { ...scope, ...destination } })) {
      throw new HttpError(409, "This name is already in use. Choose a different name.");
    }
    const result = await tx.aquaraDevice.updateMany({
      where: { ...scope, mobileRoom: room, ...(group ? { mobileGroup: group } : {}) },
      data: group ? { mobileGroup: newName } : newName ? { mobileRoom: newName } : { mobileRoom: null, mobileGroup: null },
    });
    if (result.count !== count) throw new HttpError(409, "The controls changed. Refresh and try again.");
    return result;
  });
}

export async function assignMobileGroup(db: PrismaClient, hubId: string, { deviceIds, mobileGroup, mobileRoom }: z.infer<typeof mobileGroupSchema>) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${hubId} FOR UPDATE`;
    const result = await tx.aquaraDevice.updateMany({
      where: { hubId, ...visibleAquaraDevice, id: { in: deviceIds } },
      // Omitting the room keeps each selected control in its own room.
      data: { mobileGroup, ...(mobileRoom !== undefined ? { mobileRoom } : {}) },
    });
    if (result.count !== deviceIds.length) throw new HttpError(409, "The device list changed. Refresh and select the controls again.");
    return result;
  });
}

export async function updateAquaraDevice(db: PrismaClient, hubId: string, deviceId: string, input: z.infer<typeof deviceUpdateSchema>) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${hubId} FOR UPDATE`;
    const device = await tx.aquaraDevice.findFirst({ where: { ...visibleAquaraDevice, hubId, id: deviceId } });
    if (!device) throw new HttpError(404, "Device not found");
    const data = { ...input };
    const unitId = data.condoUnitId === undefined ? device.condoUnitId : data.condoUnitId;
    const moved = unitId !== device.condoUnitId;
    if (data.icon === "scene" && (!device.supportsOnOff || device.cooling)) {
      throw new HttpError(400, "Select an Aqara scene shared as a Matter switch or plug.");
    }
    if (data.cooling16SceneId) {
      if (!device.cooling || !await tx.aquaraDevice.findFirst({
        where: { ...exposedAquaraDevice, id: data.cooling16SceneId, hubId, condoUnitId: unitId, icon: "scene", status: "Active", supportsOnOff: true },
        select: { id: true },
      })) throw new HttpError(400, "Select an enabled 16°C scene assigned to the same room and hub as this air conditioner.");
    } else if (moved && data.cooling16SceneId === undefined) {
      data.cooling16SceneId = null;
    }
    if (device.icon === "scene" && (moved || (data.icon && data.icon !== "scene"))) {
      await tx.aquaraDevice.updateMany({ where: { cooling16SceneId: deviceId }, data: { cooling16SceneId: null } });
    }
    return tx.aquaraDevice.update({ where: { id: deviceId }, data, include: deviceInclude });
  });
}

export async function syncDevices(db: PrismaClient, id: string, adapter: MatterAdapter = matterAdapter) {
  const hub = await findHub(db, id);
  if (!hub.nodeId || !hub.commissionedAt || hub.status !== "Active") throw new HttpError(409, "Pair and enable the hub before refreshing devices.");
  const pairing = { nodeId: hub.nodeId, commissionedAt: hub.commissionedAt, status: "Active" };
  const readStarted = new Date();
  let endpoints;
  try { endpoints = await adapter.endpoints(hub.nodeId); }
  catch (error) {
    await db.aquaraDevice.updateMany({ where: { hubId: id, hub: pairing, updatedAt: { lte: readStarted } }, data: { available: false } });
    throw error instanceof HttpError ? error : new HttpError(502, "Unable to read Matter devices. Check the hub's local network connection.");
  }
  // Only a successful inventory can mark an endpoint as no longer exposed.
  // Keep the room mapping and activity history in case the same endpoint returns.
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${id} FOR UPDATE`;
    const currentHub = await tx.aquaraHub.findFirst({ where: { id, ...pairing }, select: { condoUnitId: true } });
    if (!currentHub) throw new HttpError(409, "Hub pairing changed while reading devices. Refresh Devices again.");
    await tx.aquaraDevice.updateMany({
      where: { hubId: id, ...exposedAquaraDevice, endpointId: { notIn: endpoints.map(endpoint => endpoint.endpointId) }, updatedAt: { lte: readStarted } },
      data: { sourceName: null, available: false },
    });
    for (const endpoint of endpoints) {
      const existing = await tx.aquaraDevice.findUnique({ where: { hubId_endpointId: { hubId: id, endpointId: endpoint.endpointId } } });
      const replaced = !!existing && (existing.uniqueId !== (endpoint.uniqueId ?? null)
        || (!existing.uniqueId && existing.sourceName !== endpoint.name));
      const state = {
        supportsOnOff: endpoint.supportsOnOff, available: endpoint.available, reportedState: endpoint.reportedState,
        uniqueId: endpoint.uniqueId ?? null, cooling: endpoint.cooling ?? Prisma.DbNull,
        sourceName: endpoint.name, parentEndpointId: endpoint.parentEndpointId ?? null,
      };
      if (existing) {
        const usesDiscoveredName = existing.name === existing.sourceName || existing.name === `Device ${existing.endpointId}`;
        if (replaced) await tx.aquaraDevice.updateMany({ where: { cooling16SceneId: existing.id }, data: { cooling16SceneId: null } });
        await tx.aquaraDevice.update({ where: { id: existing.id }, data: {
          ...state,
          ...(existing.updatedAt >= readStarted ? { reportedState: undefined, available: undefined, cooling: undefined } : {}),
          ...(usesDiscoveredName ? { name: endpoint.name } : {}),
          ...(replaced ? { name: endpoint.name, mobileRoom: null, mobileGroup: null, condoUnitId: null, status: "Inactive", desiredState: null, icon: "lightbulb", cooling16SceneId: null } : {}),
        } });
      } else {
        await tx.aquaraDevice.create({ data: {
          ...state, hubId: id, endpointId: endpoint.endpointId, name: endpoint.name,
          condoUnitId: currentHub.condoUnitId, code: await nextCode(tx, "MDV"),
        } });
      }
    }
    await tx.aquaraHub.update({ where: { id }, data: { lastSeenAt: new Date() } });
  });
  return db.aquaraHub.findUniqueOrThrow({ where: { id }, include: hubInclude });
}

export async function pairHub(db: PrismaClient, id: string, setupCode: string, adapter: MatterAdapter = matterAdapter, onPhase?: (phase: MatterPairPhase) => void) {
  if (activeHubActions.has(id)) throw new HttpError(409, "A hub operation is already running.");
  activeHubActions.add(id);
  try {
    const hub = await findHub(db, id);
    if (hub.commissionedAt) throw new HttpError(409, "Hub is already paired. Use Refresh Devices to reconnect.");
    if (hub.status === "Inactive") throw new HttpError(409, "Enable the hub before pairing.");
    const nodeId = hub.nodeId ?? randomBytes(6).readUIntBE(0, 6).toString();
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${id} FOR UPDATE`;
      if (await tx.aquaraCommandLog.count({ where: { hubId: id, result: "pending" } })) throw new HttpError(409, "Wait for the running device command before pairing.");
      await tx.aquaraHub.update({ where: { id }, data: { nodeId, status: "Pairing" } });
    });
    if (!hub.nodeId || !await adapter.paired(nodeId)) await adapter.pair(nodeId, setupCode, onPhase);
    await db.aquaraHub.update({ where: { id }, data: { commissionedAt: hub.commissionedAt ?? new Date(), status: "Active" } });
    onPhase?.("importing");
    return await syncDevices(db, id, adapter);
  } catch (error) {
    // Preserve a successful commissioning even if the following endpoint read failed.
    const current = await db.aquaraHub.findUnique({ where: { id } });
    if (current?.status === "Pairing") await db.aquaraHub.update({ where: { id }, data: { status: "Unpaired" } });
    throw error instanceof HttpError ? error : new HttpError(502, "Unable to complete Matter pairing.");
  } finally { activeHubActions.delete(id); }
}

export const forgetHubSchema = z.object({
  confirmationCode: z.string().trim().min(1),
  commissionedAt: z.string().datetime().nullable(),
}).strict();

export async function unpairHub(db: PrismaClient, id: string, adapter: MatterAdapter = matterAdapter, forget?: z.infer<typeof forgetHubSchema>) {
  if (activeHubActions.has(id)) throw new HttpError(409, "A hub operation is already running.");
  activeHubActions.add(id);
  try {
    const hub = await findHub(db, id);
    const { nodeId } = hub;
    if (!nodeId) throw new HttpError(409, "Hub is not paired.");
    if (forget && (forget.confirmationCode !== hub.code || forget.commissionedAt !== (hub.commissionedAt?.toISOString() ?? null))) {
      throw new HttpError(409, "Hub code or pairing changed. Refresh and confirm the hub again.");
    }
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${id} FOR UPDATE`;
      if (!await tx.aquaraHub.count({ where: { id, nodeId, status: hub.status, commissionedAt: hub.commissionedAt } })) {
        throw new HttpError(409, "Hub pairing changed. Refresh and try again.");
      }
      await tx.aquaraCommandLog.updateMany({
        where: { hubId: id, result: "pending", executedAt: { lt: new Date(Date.now() - pendingGraceMs) } },
        data: { result: "unknown", completedAt: new Date(), errorMessage: "The previous operation ended without a confirmed result." },
      });
      if (await tx.aquaraCommandLog.count({ where: { hubId: id, result: "pending" } })) throw new HttpError(409, "Wait for the running device command before unpairing.");
      await tx.aquaraHub.update({ where: { id }, data: { status: "Unpairing" } });
    });
    try {
      if (forget) {
        await adapter.forget(nodeId);
      } else if ((hub.commissionedAt && hub.status !== "Unpairing") || await adapter.paired(nodeId)) {
        await adapter.unpair(nodeId);
      }
    }
    catch (error) {
      await db.aquaraHub.update({ where: { id }, data: { status: hub.status } });
      console.error({ event: forget ? "matter_forget_failed" : "matter_unpair_failed", hubId: id, error: error instanceof Error ? error.message : "Unknown Matter error" });
      if (forget) throw error instanceof HttpError ? error : new HttpError(502, "Could not clear local Matter storage. Check the server and retry Forget Hub.");
      throw error instanceof HttpError ? error : new HttpError(502, "The hub did not confirm unpairing. Its pairing and device assignments have been preserved. Check the local network and try again.");
    }
    await db.$transaction(async tx => {
      await tx.$executeRaw`
        UPDATE "AquaraCommandLog" AS log SET "deviceName" = device."name"
        FROM "AquaraDevice" AS device
        WHERE log."hubId" = ${id} AND log."deviceId" = device.id AND log."deviceName" IS NULL
      `;
      await tx.aquaraDevice.deleteMany({ where: { hubId: id } });
      await tx.aquaraHub.update({ where: { id, nodeId, status: "Unpairing" }, data: { status: "Unpaired", nodeId: null, condoUnitId: null, commissionedAt: null, lastSeenAt: null } });
    });
  } finally { activeHubActions.delete(id); }
}

export type CommandActor = { residentId: string; unitId: string; userId?: never } | { userId: string; residentId?: never; unitId?: never };

function checkResidentAccess(actor: CommandActor, device: { condoUnitId: string | null; showOnMobile: boolean }) {
  if ("residentId" in actor && (!device.showOnMobile || device.condoUnitId !== actor.unitId)) {
    throw new HttpError(403, "You do not have access to this device");
  }
}
type CommandInput = z.infer<typeof commandSchema>;
const pendingGraceMs = 120000;

export async function executeMatterCommand(db: PrismaClient, input: CommandInput, actor: CommandActor, adapter: MatterAdapter = matterAdapter) {
  const coolingCommand = "cooling" in input ? input.cooling : null;
  const on = "on" in input ? input.on : null;
  const sameCommand = (log: AquaraCommandLog) => log.deviceId === input.deviceId && log.command === on
    && JSON.stringify(log.coolingCommand) === JSON.stringify(coolingCommand);
  const verifyCapability = (device: { supportsOnOff: boolean; cooling: Prisma.JsonValue }) => {
    if (on !== null && !device.supportsOnOff) throw new HttpError(422, "This device does not support Matter On/Off control.");
    if (coolingCommand && (!device.cooling || !adapter.setCooling)) throw new HttpError(422, "This device does not expose Matter cooling controls. Refresh Devices after enabling its Matter bridge in Aqara Home.");
  };
  const device = await db.aquaraDevice.findUnique({ where: { id: input.deviceId }, include: { hub: true } });
  if (!device || device.status !== "Active" || device.sourceName === null) throw new HttpError(404, "Device not found");
  checkResidentAccess(actor, device);
  if (activeHubActions.has(device.hubId)) throw new HttpError(409, "A hub operation is already running.");
  if (!device.hub.nodeId || !device.hub.commissionedAt || device.hub.status !== "Active") throw new HttpError(409, "Hub is not paired or is inactive.");
  const requestKey = input.requestId ? `${actor.residentId ? "resident" : "user"}:${actor.residentId ?? actor.userId}:${input.requestId}` : null;
  const prior = requestKey ? await db.aquaraCommandLog.findUnique({ where: { requestKey } }) : null;
  if (prior) {
    if (!sameCommand(prior)) throw new HttpError(409, "This request ID was already used for a different command.");
    if (prior.result === "pending" && prior.executedAt.getTime() < Date.now() - pendingGraceMs) {
      await db.aquaraCommandLog.updateMany({ where: { id: prior.id, result: "pending" }, data: { result: "unknown", completedAt: new Date(), errorMessage: "The previous operation ended without a confirmed result." } });
      return db.aquaraCommandLog.findUniqueOrThrow({ where: { id: prior.id } });
    }
    return prior;
  }
  verifyCapability(device);
  if (!device.available) throw new HttpError(409, "Refresh devices to confirm the current state before sending a new command.");
  let claim;
  try {
    claim = await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${device.hubId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "AquaraDevice" WHERE id = ${device.id} FOR UPDATE`;
      const current = await tx.aquaraDevice.findUnique({ where: { id: device.id }, include: { hub: true } });
      if (!current || current.status !== "Active" || current.sourceName === null) throw new HttpError(404, "Device not found");
      checkResidentAccess(actor, current);
      if (current.hub.status !== "Active" || current.hub.nodeId !== device.hub.nodeId || activeHubActions.has(device.hubId)
        || current.uniqueId !== device.uniqueId || current.sourceName !== device.sourceName) throw new HttpError(409, "Hub setup changed. Refresh devices before trying again.");
      if (!current.available) throw new HttpError(409, "Refresh devices to confirm the current state before sending a new command.");
      verifyCapability(current);
      if (requestKey) {
        const duplicate = await tx.aquaraCommandLog.findUnique({ where: { requestKey } });
        if (duplicate) {
          if (!sameCommand(duplicate)) throw new HttpError(409, "This request ID was already used for a different command.");
          return { log: duplicate, acquired: false };
        }
      }
      // A crashed process leaves an uncertain result, never an automatic replay.
      await tx.aquaraCommandLog.updateMany({ where: { deviceId: device.id, result: "pending", executedAt: { lt: new Date(Date.now() - pendingGraceMs) } }, data: { result: "unknown", completedAt: new Date(), errorMessage: "The previous operation ended without a confirmed result." } });
      if (await tx.aquaraCommandLog.count({ where: { deviceId: device.id, result: "pending" } })) throw new HttpError(409, "A device command is already running.");
      if (on !== null) await tx.aquaraDevice.update({ where: { id: device.id }, data: { desiredState: on } });
      const log = await tx.aquaraCommandLog.create({ data: {
        hubId: device.hubId, deviceId: device.id, deviceName: current.name, residentId: actor.residentId, userId: actor.userId,
        requestId: input.requestId, requestKey, command: on, coolingCommand: coolingCommand ?? Prisma.DbNull,
      } });
      return { log, acquired: true };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && requestKey) {
      const duplicate = await db.aquaraCommandLog.findUnique({ where: { requestKey } });
      if (duplicate && sameCommand(duplicate)) return duplicate;
    }
    throw error;
  }
  if (!claim.acquired) return claim.log;
  const log = claim.log;
  try {
    const reportedCooling = coolingCommand
      ? await adapter.setCooling!(device.hub.nodeId, device.endpointId, device.uniqueId, coolingCommand)
      : null;
    const retryRead = device.icon === "lightbulb" || device.icon === "power";
    const reportedState = on !== null
      ? (await adapter.setOnOff(device.hub.nodeId, device.endpointId, on, device.uniqueId, retryRead)).reportedState
      : null;
    const confirmed = coolingCommand
      ? ("mode" in coolingCommand ? reportedCooling?.mode === coolingCommand.mode : reportedCooling?.setpoint?.celsius === coolingCommand.setpointCelsius)
      : reportedState === on;
    return await db.$transaction(async tx => {
      await tx.aquaraDevice.update({ where: { id: device.id }, data: {
        reportedState: on === null ? undefined : reportedState,
        cooling: reportedCooling ?? undefined, available: true,
      } });
      await tx.aquaraHub.update({ where: { id: device.hubId }, data: { lastSeenAt: new Date() } });
      return tx.aquaraCommandLog.update({ where: { id: log.id }, data: {
        result: confirmed ? "succeeded" : "acknowledged", reportedState, reportedCooling: reportedCooling ?? Prisma.DbNull,
        completedAt: new Date(), errorMessage: null,
      } });
    });
  } catch (error) {
    if (error instanceof HttpError && (error.status === 409 || error.status === 422)) {
      return db.aquaraCommandLog.update({ where: { id: log.id }, data: {
        result: error.status === 409 ? "conflict" : "rejected", completedAt: new Date(), errorMessage: error.message,
      } });
    }
    return db.$transaction(async tx => {
      await tx.aquaraDevice.update({ where: { id: device.id }, data: { available: false } });
      return tx.aquaraCommandLog.update({ where: { id: log.id }, data: {
        result: "unknown", completedAt: new Date(), errorMessage: "The device command could not be confirmed. Refresh devices before trying a new request.",
      } });
    });
  }
}

export function commandResponse(log: Pick<AquaraCommandLog, "id" | "result" | "command" | "coolingCommand" | "reportedState" | "reportedCooling" | "errorMessage">) {
  const statusCodes: Record<string, number> = { succeeded: 200, acknowledged: 200, pending: 202, conflict: 409, rejected: 422 };
  return Response.json({
    status: log.result, desiredState: log.command, reportedState: log.reportedState, logId: log.id,
    confirmation: log.result === "succeeded" ? "matter-read-back" : log.result === "acknowledged" ? "matter-acknowledgement" : null,
    ...(log.coolingCommand ? { coolingCommand: log.coolingCommand, cooling: log.reportedCooling } : {}),
    ...(log.errorMessage ? { error: log.errorMessage } : {}),
  }, { status: statusCodes[log.result] ?? 502 });
}
