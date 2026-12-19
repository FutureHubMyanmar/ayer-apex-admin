import { vipPhoto } from "@/lib/server/vip-photo";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { serviceRequestScope } from "@/lib/service-permissions";
import type { Prisma } from "@prisma/client";
import { canReadMobileManagerData, requireStaff } from "@/lib/server/mobile-auth";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { taskAssignedTo } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request, { params }: { params: { id: string } }) => {
  let scope: Prisma.MaintenanceRequestWhereInput;
  if ((req.headers.get("authorization") ?? "").toLowerCase().startsWith("bearer ")) {
    const { staff } = await requireStaff(req);
    scope = await canReadMobileManagerData(staff) ? {} : { workOrders: { some: taskAssignedTo(staff.id) } };
  } else {
    const session = await requireSession();
    assertCan(getResource("maintenance-requests"), session, "read");
    scope = serviceRequestScope(session);
  }
  const image = await prisma.visitorImageImport.findFirst({
    where: { requestId: params.id, request: { is: { ...scope, category: "VIP-Visitor" } } },
    select: { requestId: true, path: true, imageBase64: true },
  });
  if (!image || image.path.startsWith("demo://")) throw new HttpError(404, "Image not found");
  const photo = await vipPhoto(image);
  if (!photo) throw new HttpError(404, "Image not found");
  const bytes = Buffer.from(photo, "base64");
  const contentType = /\.jpe?g$/i.test(image.path) ? "image/jpeg" : "image/png";
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
});
