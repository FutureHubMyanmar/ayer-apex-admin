import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { assignMobileGroup, deviceInclude, mobileGroupSchema, requireAquaraAdmin, visibleAquaraDevice } from "@/lib/server/aquara/matter-service";

export const PATCH = handle(async (request: Request, { params }: { params: { id: string } }) => {
  await requireAquaraAdmin();
  const input = mobileGroupSchema.parse(await request.json());
  return Response.json(await assignMobileGroup(prisma, params.id, input));
});

export const GET = handle(async (_request: Request, { params }: { params: { id: string } }) => {
  await requireAquaraAdmin();
  return Response.json({ devices: await prisma.aquaraDevice.findMany({ where: { hubId: params.id, ...visibleAquaraDevice }, include: deviceInclude, orderBy: { endpointId: "asc" } }) });
});
