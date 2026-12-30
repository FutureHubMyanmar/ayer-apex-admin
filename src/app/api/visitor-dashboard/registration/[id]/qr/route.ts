import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireModuleSession } from "@/lib/server/session";
import { visitorDoorQrResponse } from "@/lib/server/hikcentral/visitor-door";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  assertCan(getResource("visitor-passes"), await requireModuleSession("visitors"), "read");
  return visitorDoorQrResponse(prisma, params.id);
});
