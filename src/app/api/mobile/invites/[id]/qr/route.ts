import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { visitorDoorQrResponse } from "@/lib/server/hikcentral/visitor-door";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const resident = await requireResident(req);
  const ifNoneMatch = req.headers.get("X-Visitor-QR-Cache") === "revalidate"
    ? req.headers.get("If-None-Match") : undefined;
  return visitorDoorQrResponse(prisma, params.id, requireUnit(resident), ifNoneMatch);
});
