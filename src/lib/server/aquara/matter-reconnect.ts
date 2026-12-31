import type { PrismaClient } from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
import { matterAdapter, type MatterAdapter } from "./matter-adapter";

type PairedHub = { id: string; nodeId: string; commissionedAt: Date };

// Recovery only observes devices. Explicit inventory sync owns discovery, removal and reassignment.
export async function reconnectHub(db: PrismaClient, hub: PairedHub, adapter: Pick<MatterAdapter, "endpoints"> = matterAdapter) {
  const started = new Date();
  const pairing = { nodeId: hub.nodeId, commissionedAt: hub.commissionedAt, status: "Active" };
  const devices = { hubId: hub.id, sourceName: { not: null }, updatedAt: { lte: started } };
  let endpoints;
  try {
    endpoints = await adapter.endpoints(hub.nodeId);
  } catch {
    await db.aquaraDevice.updateMany({
      where: { ...devices, hub: pairing, available: true }, data: { available: false },
    });
    return false;
  }
  const byEndpoint = new Map(endpoints.map(endpoint => [endpoint.endpointId, endpoint]));
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${hub.id} FOR UPDATE`;
    if (!await tx.aquaraHub.findFirst({ where: { id: hub.id, ...pairing }, select: { id: true } })) return;
    const known = await tx.aquaraDevice.findMany({ where: devices });
    for (const device of known) {
      const endpoint = byEndpoint.get(device.endpointId);
      const matches = endpoint && (device.uniqueId
        ? device.uniqueId === endpoint.uniqueId
        : device.sourceName === endpoint.name);
      const online = matches && endpoint.available ? endpoint : undefined;
      const available = !!online;
      const reportedState = online ? online.reportedState : device.reportedState;
      const cooling = online?.cooling;
      if (device.available === available && device.reportedState === reportedState
        && (!cooling || isDeepStrictEqual(device.cooling, cooling))) continue;
      await tx.aquaraDevice.updateMany({
        where: { id: device.id, updatedAt: device.updatedAt },
        data: { available, reportedState, cooling: cooling ?? undefined },
      });
    }
    await tx.aquaraHub.update({ where: { id: hub.id }, data: { lastSeenAt: started } });
  });
  return true;
}

const runtime = globalThis as typeof globalThis & { matterReconnectTimer?: NodeJS.Timeout };

export function startMatterReconnectWorker(db: PrismaClient) {
  if (runtime.matterReconnectTimer) return;
  const busy = new Set<string>();
  let listing = false;
  async function poll() {
    if (listing) return;
    listing = true;
    try {
      const hubs = await db.aquaraHub.findMany({
        where: { status: "Active", nodeId: { not: null }, commissionedAt: { not: null } },
        select: { id: true, nodeId: true, commissionedAt: true },
      });
      for (const { id, nodeId, commissionedAt } of hubs) {
        if (!nodeId || !commissionedAt || busy.has(id)) continue;
        busy.add(id);
        void reconnectHub(db, { id, nodeId, commissionedAt })
          .catch(error => console.error("Matter reconnect failed", id, error))
          .finally(() => busy.delete(id));
      }
    } catch (error) {
      console.error("Could not list paired Matter hubs", error);
    } finally { listing = false; }
  }
  runtime.matterReconnectTimer = setInterval(poll, 30_000).unref();
  void poll();
}
