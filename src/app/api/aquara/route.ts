import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { createHub, hubInclude, hubSchema, requireAquaraAdmin } from "@/lib/server/aquara/matter-service";
import { matterHubView } from "@/lib/server/aquara/matter-jobs";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireAquaraAdmin();
  const [hubs, rooms] = await Promise.all([
    prisma.aquaraHub.findMany({ include: hubInclude, orderBy: { name: "asc" } }),
    prisma.unit.findMany({
      select: { id: true, unitNumber: true, building: { select: { name: true } }, floor: { select: { name: true } } },
      orderBy: [{ building: { name: "asc" } }, { unitNumber: "asc" }],
    }),
  ]);
  return Response.json({ hubs: hubs.map(matterHubView), units: rooms.map(room => ({
    value: room.id, label: [room.building?.name, room.floor?.name, room.unitNumber].filter(Boolean).join(" · "),
  })) });
});

export const POST = handle(async (request: Request) => {
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "create");
  return Response.json({ hub: matterHubView(await createHub(prisma, hubSchema.parse(await request.json()))) }, { status: 201 });
});
