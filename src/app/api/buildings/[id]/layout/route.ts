import {assertNativeEdit} from "@/lib/server/native-modules";
import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireModuleSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

const cell = z.number().min(0).max(200);
const schema = z.object({
  layoutCols: z.number().int().min(1).max(60),
  layoutRows: z.number().int().min(1).max(60),
  floorHeight: z.number().min(1).max(20),
  units: z.array(
    z.object({
      id: z.string(),
      // null clears the position so the unit is auto-arranged again
      x: cell.nullable(),
      y: cell.nullable(),
      w: z.number().min(0.5).max(60),
      d: z.number().min(0.5).max(60),
    })
  ),
});

/** Saves the floor-plan editor: grid size, storey height and every unit's cell position. */
export const PUT = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("property", MANAGER_ROLES);
  assertPageAction(session, "building-layout", "edit");
  const input = schema.parse(await req.json());

  const building=await prisma.$transaction(async tx=>{
    const record=await tx.building.findUniqueOrThrow({where:{id:params.id},select:{id:true,name:true}});
    await assertNativeEdit(tx,"buildings",session,record.id,{"layout-cols":input.layoutCols,"layout-rows":input.layoutRows,"floor-height":input.floorHeight});
    await tx.building.update({where:{id:record.id},data:{layoutCols:input.layoutCols,layoutRows:input.layoutRows,floorHeight:input.floorHeight}});
    for(const u of input.units){
      await assertNativeEdit(tx,"units",session,u.id,{});
      const saved=await tx.unit.updateMany({where:{id:u.id,buildingId:record.id},data:{layoutX:u.x,layoutY:u.y,layoutW:u.w,layoutD:u.d}});
      if(!saved.count) throw new HttpError(400,"Unit does not belong to the building");
    }
    return record;
  },{isolationLevel:"Serializable"});
  await writeAccessLog(session.user.name ?? "Unknown", `Updated 3D layout: ${building.name}`, clientIp(req));
  return NextResponse.json({ ok: true });
});
