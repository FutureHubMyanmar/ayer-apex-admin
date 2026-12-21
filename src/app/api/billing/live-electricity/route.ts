import { Prisma } from "@prisma/client";
import { defaultMeterSettings, meterReading, meterSettings } from "@/lib/electricity-meter";
import { prisma } from "@/lib/prisma";
import { readSwitchStates } from "@/lib/server/aquara/matter-adapter";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function snapshot() {
  const [setting, hubs] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "electricity-meter" }, select: { value: true } }),
    prisma.aquaraHub.findMany({
      where: { status: "Active", nodeId: { not: null }, commissionedAt: { not: null } },
      select: {
        nodeId: true,
        devices: {
          where: {
            status: "Active", sourceName: { not: null }, supportsOnOff: true,
            icon: { not: "scene" }, cooling: { equals: Prisma.DbNull },
          },
          select: { endpointId: true, parentEndpointId: true, uniqueId: true },
        },
      },
    }),
  ]);
  const settings = meterSettings.parse(setting?.value ?? defaultMeterSettings);
  const readings = await Promise.all(hubs.map(async ({ nodeId, devices }) => {
    if (!nodeId || !devices.length) return [];
    return readSwitchStates(nodeId, devices).catch(() => devices.map(() => null));
  }));
  return meterReading(readings.flat(), settings);
}

// Share a single hub read across concurrent dashboard viewers.
let pending: ReturnType<typeof snapshot> | undefined;
export const GET = handle(async () => {
  const session = await requireSession();
  assertCan(getResource("utility-bills"), session, "read");
  pending ??= snapshot().finally(() => { pending = undefined; });
  return Response.json(await pending, { headers: { "Cache-Control": "private, no-store" } });
});
