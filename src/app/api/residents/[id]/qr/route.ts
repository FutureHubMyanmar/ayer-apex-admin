import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES, handle, requireModuleSession } from "@/lib/server/session";
import { residentQrResponse } from "@/lib/server/hikcentral/resident-door";

export const dynamic = "force-dynamic";
export const GET = handle(async (_req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  await requireModuleSession("residents", ADMIN_ROLES);
  return residentQrResponse(prisma, params.id);
});
