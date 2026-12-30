import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { assignMobileGroup, deviceInclude, editMobileLayout, mobileGroupSchema, mobileLayoutEditSchema, requireAquaraAdmin, visibleAquaraDevice } from "@/lib/server/aquara/matter-service";

export const PATCH = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  const body = await request.json();
  if (body && Object.hasOwn(body, "newName")) {
    return Response.json(await editMobileLayout(prisma, params.id, mobileLayoutEditSchema.parse(body)));
  }
  const input = mobileGroupSchema.parse(body);
  return Response.json(await assignMobileGroup(prisma, params.id, input));
});

export const GET = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  await requireAquaraAdmin();
  return Response.json({ devices: await prisma.aquaraDevice.findMany({ where: { hubId: params.id, ...visibleAquaraDevice }, include: deviceInclude, orderBy: { endpointId: "asc" } }) });
});
