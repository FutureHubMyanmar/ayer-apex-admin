import { prisma } from "@/lib/prisma";
import { getRecord, getResource } from "@/lib/server/crud";
import { requireServiceStaff } from "@/lib/server/mobile-auth";
import { taskAssignedTo } from "@/lib/server/service-workflow";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request, { params: { id, stage } }: { params: { id: string; stage: string } }) => {
  if (!["before_image", "after_image"].includes(stage)) throw new HttpError(404, "Photo not found");
  const assignment = req.headers.has("authorization")
    ? taskAssignedTo((await requireServiceStaff(req)).staff.id)
    : null;
  if (!assignment) await getRecord(getResource("work-orders"), id, await requireSession());
  if (assignment && !await prisma.workOrder.findFirst({ where: { id, ...assignment }, select: { id: true } })) {
    throw new HttpError(404, "Photo not found");
  }
  const [photo] = await prisma.$queryRaw<{ data: Buffer | null }[]>`
    SELECT CASE WHEN ${stage} = 'before_image' THEN "startPhoto" ELSE "completionPhoto" END AS data
    FROM "WorkOrder" WHERE id = ${id}`;
  if (!photo?.data) throw new HttpError(404, "Photo not found");
  return new Response(new Uint8Array(photo.data), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
});
