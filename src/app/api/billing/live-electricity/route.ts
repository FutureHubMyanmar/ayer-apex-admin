import { defaultMeterSettings, meterReading, meterSettings } from "@/lib/electricity-meter";
import { prisma } from "@/lib/prisma";
import { readSwitchStates } from "@/lib/server/aquara/matter-adapter";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function snapshot() {
  const [setting, hubs] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "electricity-meter" } }),
    prisma.aquaraHub.findMany({
      where: { status: "Active", nodeId: { not: null }, commissionedAt: { not: null } },
      select: {
        nodeId: true,
        devices: {
          where: { status: "Active", sourceName: { not: null } },
          select: { endpointId: true, parentEndpointId: true, uniqueId: true, sourceName: true, supportsOnOff: true },
        },
      },
    }),
  ]);
  const readings = await Promise.all(hubs.map(async ({ nodeId, devices }) => {
    const switches = new Set(devices.filter(d => /\bZ1[ -]*Pro\b/i.test(d.sourceName ?? "")).map(d => d.endpointId));
    const channels = devices.filter(d => d.supportsOnOff && (switches.has(d.endpointId)
      || (d.parentEndpointId !== null && switches.has(d.parentEndpointId))));
    if (!nodeId || !channels.length) return [];
    return readSwitchStates(nodeId, channels).catch(() => channels.map(() => null));
  }));
  return meterReading(readings.flat(), meterSettings.parse(setting?.value ?? defaultMeterSettings));
}

// Share a single hub read across concurrent dashboard viewers.
let pending: ReturnType<typeof snapshot> | undefined;
export const GET = handle(async () => {
  const session = await requireSession();
  assertCan(getResource("utility-bills"), session, "read");
  pending ??= snapshot().finally(() => { pending = undefined; });
  return Response.json(await pending, { headers: { "Cache-Control": "private, no-store" } });
});
