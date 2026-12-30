import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { hubInclude, hubUpdateData, hubUpdateSchema, requireAquaraAdmin } from "@/lib/server/aquara/matter-service";
import { matterHubView } from "@/lib/server/aquara/matter-jobs";

type Context = { params: Promise<{ id: string }> };
export const GET = handle(async (_request: Request, context: Context) => {
  const params = await context.params;
  await requireAquaraAdmin();
  const hub = await prisma.aquaraHub.findUnique({ where: { id: params.id }, include: hubInclude });
  if (!hub) throw new HttpError(404, "Hub not found");
  return Response.json({ hub: matterHubView(hub) });
});
export const PATCH = handle(async (request: Request, context: Context) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  const data = hubUpdateSchema.parse(await request.json());
  const current = await prisma.aquaraHub.findUnique({ where: { id: params.id } });
  if (!current) throw new HttpError(404, "Hub not found");
  if (data.status === "Active" && !current.commissionedAt) throw new HttpError(409, "Pair the hub before enabling it.");
  return Response.json({ hub: matterHubView(await prisma.aquaraHub.update({ where: { id: params.id }, data: hubUpdateData(data), include: hubInclude })) });
});
export const DELETE = handle(async (_request: Request, context: Context) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "delete");
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "AquaraHub" WHERE id = ${params.id} FOR UPDATE`;
    const hub = await tx.aquaraHub.findUnique({ where: { id: params.id } });
    if (!hub) throw new HttpError(404, "Hub not found");
    if (hub.nodeId || hub.commissionedAt || hub.status === "Pairing") throw new HttpError(409, "Unpair the hub before removing it.");
    await tx.aquaraHub.delete({ where: { id: params.id } });
  });
  return Response.json({ success: true });
});
