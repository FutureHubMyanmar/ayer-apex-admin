import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { forgetHubSchema, requireAquaraAdmin, unpairHub } from "@/lib/server/aquara/matter-service";
import { clearPairingJobs, pairingJobFor } from "@/lib/server/aquara/matter-jobs";

export const POST = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  const confirmation = forgetHubSchema.parse(await request.json().catch(() => null));
  if (pairingJobFor(params.id)?.state === "running") throw new HttpError(409, "Wait for pairing to finish.");
  await unpairHub(prisma, params.id, undefined, confirmation);
  clearPairingJobs(params.id);
  return Response.json({ success: true });
});
