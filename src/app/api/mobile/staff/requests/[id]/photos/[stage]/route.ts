import {mobileModuleWhere} from "@/lib/server/native-modules";
import {staffModuleActor} from "@/lib/server/mobile-auth";
import { prisma } from "@/lib/prisma";
import { getRecord, getResource } from "@/lib/server/crud";
import { requireServiceStaff } from "@/lib/server/mobile-auth";
import { taskAssignedTo } from "@/lib/server/service-workflow";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request, context: { params: Promise<{ id: string; stage: string }> }) => {
  const { id, stage } = await context.params;
  if (!["before_image", "after_image"].includes(stage)) throw new HttpError(404, "Photo not found");
  const staff=req.headers.has("authorization")?(await requireServiceStaff(req)).staff:null;
  if (!staff) await getRecord(getResource("work-orders"), id, await requireSession());
  const actor=staff && staffModuleActor(staff);
  const [tasks,requests]=actor?await Promise.all([mobileModuleWhere("work-orders",actor),mobileModuleWhere("maintenance-requests",actor)]):[];
  if(staff && !await prisma.workOrder.findFirst({where:{id,...taskAssignedTo(staff.id),AND:[{id:tasks},...(requests?[{OR:[{requestId:null},{requestId:requests}]}]:[])]},select:{id:true}})){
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
