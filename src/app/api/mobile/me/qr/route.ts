import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { residentQrResponse } from "@/lib/server/hikcentral/resident-door";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  return residentQrResponse(prisma, resident.id);
});
