import {mobileModuleWhere,nativeScope,nativeScreen} from "@/lib/server/native-modules";
import {staffModuleActor} from "@/lib/server/mobile-auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isManagerStaff, requireResident, requireStaff } from "@/lib/server/mobile-auth";
import { readServicePhoto, readServiceTaskPhoto } from "@/lib/server/service-photos";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(
  async (
    req: Request,
    { params }: { params: Promise<{ requestId: string; stage: string }> },
  ) => {
    const { requestId, stage } = await params;
    if (stage !== "start" && stage !== "done") throw new HttpError(400, "Invalid photo stage");
    const taskId = new URL(req.url).searchParams.get("taskId");

    const authHeader = (req.headers.get("authorization") ?? "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const staffSession = await requireStaff(req).catch(error => {
        if (error instanceof HttpError && error.status === 401) return null;
        throw error;
      });
      const actor=staffSession?staffModuleActor(staffSession.staff):await requireResident(req);
      const [requests,tasks]=await Promise.all([mobileModuleWhere("maintenance-requests",actor),mobileModuleWhere("work-orders",actor)]);
      if((requests && !requests.in.includes(requestId)) || (tasks && (!taskId || !tasks.in.includes(taskId)))) throw new HttpError(404,"Service photo not found");
      if (staffSession) {
        if (taskId !== null && !isManagerStaff(staffSession.staff)) {
          throw new HttpError(403, "Manager permission required");
        }
      } else {
        const resident = await requireResident(req);
        const reqRow = await prisma.maintenanceRequest.findFirst({
          where: { id: requestId, unitId: resident.unitId ?? "__none__" },
          select: { id: true },
        });
        if (!reqRow) throw new HttpError(404, "Service photo not found");
      }
    } else {
      if (taskId !== null) throw new HttpError(401, "Please sign in again");
      const session=await requireSession();
      const scope=await nativeScope("maintenance-requests",session);
      if(scope && !(await nativeScreen(scope,false,requestId)).rows.length) throw new HttpError(404,"Service photo not found");
      if(await nativeScope("work-orders",session)) throw new HttpError(404,"Use the authorized task photo endpoint");
    }

    const bytes = taskId === null
      ? await readServicePhoto(requestId, stage)
      : await readServiceTaskPhoto(requestId, taskId, stage);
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
