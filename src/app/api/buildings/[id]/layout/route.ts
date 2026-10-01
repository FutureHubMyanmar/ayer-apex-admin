import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireSession } from "@/lib/server/session";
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
export const PUT = handle(async (req: Request, { params }: { params: { id: string } }) => {
  const session = await requireSession(MANAGER_ROLES);
  const input = schema.parse(await req.json());

  const building = await prisma.building.findUnique({ where: { id: params.id }, select: { id: true, name: true } });
  if (!building) throw new HttpError(404, "Building not found");
  const ids = input.units.map((u) => u.id);
  const owned = await prisma.unit.count({ where: { id: { in: ids }, buildingId: building.id } });
  if (owned !== ids.length) throw new HttpError(400, "Some units do not belong to this building");

  await prisma.$transaction([
    prisma.building.update({
      where: { id: building.id },
      data: { layoutCols: input.layoutCols, layoutRows: input.layoutRows, floorHeight: input.floorHeight },
    }),
    ...input.units.map((u) =>
      prisma.unit.update({ where: { id: u.id }, data: { layoutX: u.x, layoutY: u.y, layoutW: u.w, layoutD: u.d } })
    ),
  ]);

  await writeAccessLog(session.user.name ?? "Unknown", `Updated 3D layout: ${building.name}`, clientIp(req));
  return NextResponse.json({ ok: true });
});
