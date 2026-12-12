import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireAquaraAdmin, unpairHub } from "@/lib/server/aquara/matter-service";
import { clearPairingJobs } from "@/lib/server/aquara/matter-jobs";

export const POST = handle(async (_request: Request, { params }: { params: { id: string } }) => {
  await requireAquaraAdmin();
  await unpairHub(prisma, params.id);
  clearPairingJobs(params.id);
  return Response.json({ success: true });
});
