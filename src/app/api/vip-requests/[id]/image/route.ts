import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRecord, getResource } from "@/lib/server/crud";
import { requireStaff } from "@/lib/server/mobile-auth";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { taskAssignedTo } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request, { params }: { params: { id: string } }) => {
  if ((req.headers.get("authorization") ?? "").toLowerCase().startsWith("bearer ")) {
    const { staff } = await requireStaff(req);
    const task = await prisma.workOrder.findFirst({ where: { requestId: params.id, ...taskAssignedTo(staff.id), request: { is: { category: "VIP-Visitor" } } }, select: { id: true } });
    if (!task) throw new HttpError(404, "VIP request not found");
  } else {
    const session = await requireSession();
    const request = await getRecord(getResource("maintenance-requests"), params.id, session);
    if (request._raw.category !== "VIP-Visitor") throw new HttpError(404, "VIP request not found");
  }
  const images = await prisma.$queryRaw<{ path: string }[]>`SELECT "path" FROM "VisitorImageImport" WHERE "requestId" = ${params.id}`;
  if (!images[0]) throw new HttpError(404, "Image not found");
  const bytes = await readFile(images[0].path).catch(() => null);
  if (!bytes) throw new HttpError(404, "Image not found");
  const contentType = /\.jpe?g$/i.test(images[0].path) ? "image/jpeg" : "image/png";
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
});
