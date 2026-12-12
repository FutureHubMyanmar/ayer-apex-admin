import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { deviceInclude, requireAquaraAdmin, visibleAquaraDevice } from "@/lib/server/aquara/matter-service";

export const GET = handle(async (_request: Request, { params }: { params: { id: string } }) => {
  await requireAquaraAdmin();
  return Response.json({ devices: await prisma.aquaraDevice.findMany({ where: { hubId: params.id, ...visibleAquaraDevice }, include: deviceInclude, orderBy: { endpointId: "asc" } }) });
});
