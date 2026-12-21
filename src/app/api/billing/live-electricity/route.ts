import { measuredPower } from "@/lib/electricity-meter";
import { prisma } from "@/lib/prisma";
import { readActivePower } from "@/lib/server/aquara/matter-adapter";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function snapshot() {
  const hubs = await prisma.aquaraHub.findMany({
      where: { status: "Active", nodeId: { not: null }, commissionedAt: { not: null } },
      select: {
        nodeId: true,
        devices: {
          where: { status: "Active" },
          select: { endpointId: true, parentEndpointId: true, uniqueId: true },
        },
      },
  });
  const readings = await Promise.all(hubs.map(async ({ nodeId, devices }) => {
    if (!nodeId || !devices.length) return [];
    return readActivePower(nodeId, devices).catch(() => [null]);
  }));
  return measuredPower(readings.flat());
}

// Share a single hub read across concurrent dashboard viewers.
let pending: ReturnType<typeof snapshot> | undefined;
export const GET = handle(async () => {
  const session = await requireSession();
  assertCan(getResource("utility-bills"), session, "read");
  pending ??= snapshot().finally(() => { pending = undefined; });
  return Response.json(await pending, { headers: { "Cache-Control": "private, no-store" } });
});
