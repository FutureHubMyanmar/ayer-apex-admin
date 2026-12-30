import { assertPageAction } from "@/lib/server/page-action-access";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { pairingSchema, requireAquaraAdmin } from "@/lib/server/aquara/matter-service";
import { pairingJobFor, startPairingJob } from "@/lib/server/aquara/matter-jobs";

export const POST = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireAquaraAdmin();
  assertPageAction(session, "aquara", "edit");
  const { setupCode } = pairingSchema.parse(await request.json());
  return Response.json(await startPairingJob(prisma, params.id, setupCode), { status: 202 });
});

export const GET = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  await requireAquaraAdmin();
  const job = pairingJobFor(params.id);
  const requestedId = new URL(request.url).searchParams.get("jobId");
  if (!job || (requestedId && requestedId !== job.id)) throw new HttpError(404, "Pairing job not found. Refresh the hub and open a new pairing window if needed.");
  return Response.json(job);
});
