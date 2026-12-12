import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireAquaraAdmin, syncDevices } from "@/lib/server/aquara/matter-service";
import { matterHubView } from "@/lib/server/aquara/matter-jobs";

export const POST = handle(async (_request: Request, { params }: { params: { id: string } }) => {
  await requireAquaraAdmin();
  return Response.json({ hub: matterHubView(await syncDevices(prisma, params.id)) });
});
