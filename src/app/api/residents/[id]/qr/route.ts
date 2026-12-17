import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES, handle, requireSession } from "@/lib/server/session";
import { residentQrResponse } from "@/lib/server/hikcentral/resident-door";

export const dynamic = "force-dynamic";
export const GET = handle(async (_req: Request, { params }: { params: { id: string } }) => {
  await requireSession(ADMIN_ROLES);
  return residentQrResponse(prisma, params.id);
});
