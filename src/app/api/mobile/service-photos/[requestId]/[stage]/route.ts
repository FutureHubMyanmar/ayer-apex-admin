import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireResident, requireStaff } from "@/lib/server/mobile-auth";
import { readServicePhoto, type ServicePhotoStage } from "@/lib/server/service-photos";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(
  async (
    req: Request,
    { params }: { params: { requestId: string; stage: string } },
  ) => {
    const stage = params.stage === "start" || params.stage === "done"
      ? (params.stage as ServicePhotoStage)
      : null;
    if (!stage) throw new HttpError(400, "Invalid photo stage");

    const authHeader = (req.headers.get("authorization") ?? "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      // Allow either signed-in Staff (Manager / Servicer) or the Resident who owns the unit.
      let authorized = false;
      try {
        await requireStaff(req);
        authorized = true;
      } catch {
        const resident = await requireResident(req);
        const reqRow = await prisma.maintenanceRequest.findFirst({
          where: { id: params.requestId, unitId: resident.unitId ?? "__none__" },
          select: { id: true },
        });
        if (!reqRow) throw new HttpError(404, "Service photo not found");
        authorized = true;
      }
      if (!authorized) throw new HttpError(401, "Unauthorized");
    } else {
      await requireSession();
    }

    const bytes = await readServicePhoto(params.requestId, stage);
    if (!bytes) throw new HttpError(404, "Service photo not found");

    const isPng =
      bytes.length >= 8 &&
      bytes[0] === 137 &&
      bytes[1] === 80 &&
      bytes[2] === 78 &&
      bytes[3] === 71;

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": isPng ? "image/png" : "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
);
