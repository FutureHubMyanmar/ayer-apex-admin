import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireSession } from "@/lib/server/session";
import { visitorDoorQrResponse } from "@/lib/server/hikcentral/visitor-door";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: { params: { id: string } }) => {
  assertCan(getResource("visitor-passes"), await requireSession(), "read");
  return visitorDoorQrResponse(prisma, params.id);
});
