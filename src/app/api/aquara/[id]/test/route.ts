import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { commandResponse, commandSchema, executeMatterCommand, requireAquaraAdmin } from "@/lib/server/aquara/matter-service";

export const POST = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  const input = commandSchema.parse(await request.json());
  const device = await prisma.aquaraDevice.findFirst({ where: { id: input.deviceId, hubId: params.id }, select: { id: true } });
  if (!device) return Response.json({ error: "Device not found" }, { status: 404 });
  return commandResponse(await executeMatterCommand(prisma, input, { userId: session.user.id }));
});
