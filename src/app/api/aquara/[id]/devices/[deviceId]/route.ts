import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { deviceUpdateSchema, requireAquaraAdmin, updateAquaraDevice } from "@/lib/server/aquara/matter-service";

type Context = { params: Promise<{ id: string; deviceId: string }> };
export const PATCH = handle(async (request: Request, context: Context) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  const data = deviceUpdateSchema.parse(await request.json());
  return Response.json({ device: await updateAquaraDevice(prisma, params.id, params.deviceId, data) });
});
export const DELETE = handle(async (_request: Request, context: Context) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "delete");
  // Keep the endpoint record so a hub refresh does not import it again.
  const result = await prisma.aquaraDevice.updateMany({ where: { id: params.deviceId, hubId: params.id }, data: { status: "Hidden", condoUnitId: null } });
  if (!result.count) throw new HttpError(404, "Device not found");
  return Response.json({ success: true });
});
