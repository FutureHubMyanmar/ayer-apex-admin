import { readFile } from "node:fs/promises";
import { isParkingStaff } from "@/lib/server/parking-arrival";
import { vipPhoto } from "@/lib/server/vip-photo";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { serviceRequestScope } from "@/lib/service-permissions";
import type { Prisma } from "@prisma/client";
import { isVipStaff } from "@/lib/server/vip-visit";
import { requireStaff } from "@/lib/server/mobile-auth";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { taskAssignedTo } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  let scope: Prisma.VipVisitorWhereInput;
  if ((req.headers.get("authorization") ?? "").toLowerCase().startsWith("bearer ")) {
    const { staff } = await requireStaff(req);
    if (isParkingStaff(staff)) {
      const image = await prisma.parkingArrival.findFirst({
        where: { id: params.id, task: { is: taskAssignedTo(staff.id) } },
        select: { imageBase64: true, path: true },
      });
      if (!image || !/\.(png|jpe?g)$/i.test(image.path)) throw new HttpError(404, "Image not found");
      const bytes = image.imageBase64 ? Buffer.from(image.imageBase64, "base64") : await readFile(image.path).catch(() => null);
      if (!bytes?.length) throw new HttpError(404, "Image not found");
      return photoResponse(bytes, image.path);
    }
    if (!isVipStaff(staff)) throw new HttpError(403, "Visitor access required");
    scope = {};
  } else {
    const session = await requireModuleSession("visitors");
    assertCan(getResource("maintenance-requests"), session, "read");
    scope = serviceRequestScope(session);
  }
  const image = await prisma.visitorImageImport.findFirst({
    where: { requestId: params.id, vip: { is: scope } },
    select: { requestId: true, path: true, imageBase64: true },
  });
  if (!image || image.path.startsWith("demo://")) throw new HttpError(404, "Image not found");
  const photo = await vipPhoto(image);
  if (!photo) throw new HttpError(404, "Image not found");
  return photoResponse(Buffer.from(photo, "base64"), image.path);
});

function photoResponse(bytes: Buffer, path: string) {
  const contentType = /\.jpe?g$/i.test(path) ? "image/jpeg" : "image/png";
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
