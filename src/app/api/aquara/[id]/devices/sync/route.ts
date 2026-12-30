import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireAquaraAdmin, syncDevices } from "@/lib/server/aquara/matter-service";
import { matterHubView } from "@/lib/server/aquara/matter-jobs";

export const POST = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  return Response.json({ hub: matterHubView(await syncDevices(prisma, params.id)) });
});
