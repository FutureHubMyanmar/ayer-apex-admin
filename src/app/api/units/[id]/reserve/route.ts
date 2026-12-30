import {nativeScope,nativeScreen,mutateNative} from "@/lib/server/native-modules";
import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

export const POST = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("property");
  assertPageAction(session, "units", "edit");
  const units = getResource("units");
  assertCan(units, session, "write");
  const scope=await nativeScope("units",session);
  if(scope){
    const row=(await nativeScreen(scope,false,params.id)).rows[0];
    if(!row) throw new HttpError(404,"Unit unavailable");
    const step=scope.definition.workflows.find(w=>w.from===row.state && w.to==="Reserved" && row.actions.some(a=>a.key===w.key));
    if(!step) throw new HttpError(403,"Reservation workflow unavailable");
    await mutateNative("units",session,{operation:"transition",id:row.id,version:row.version,action:step.key});
    await writeAccessLog(session.user.name ?? "Unknown", `Reserved unit ${params.id}`, clientIp(req));
    return NextResponse.json({ok:true});
  }
  // Check availability in the write itself, including when two staff book at once.
  const result = await prisma.unit.updateMany({
    where: {
      ...units.where, ...units.whereForSession?.(session),
      id: params.id, status: "Available", residents: { none: { status: "Active" } },
    },
    data: { status: "Reserved" },
  });
  if (!result.count) throw new HttpError(409, "This unit is no longer available.");
  await writeAccessLog(session.user.name ?? "Unknown", `Reserved unit ${params.id}`, clientIp(req));
  return NextResponse.json({ ok: true });
});
