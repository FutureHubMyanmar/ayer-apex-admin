import { assertPageAction } from "@/lib/server/page-action-access";
import { z } from "zod";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const PATCH = handle(async (request: Request) => {
  const session = await requireSession();
  assertPageAction(session, "users", "edit");
  assertCan(getResource("users"), session, "write");
  const { source, id, roleId } = z.object({
    source: z.enum(["staff", "residents"]), id: z.string().min(1), roleId: z.string().min(1).nullable(),
  }).parse(await request.json());
  if (source === "staff") {
    const result = await prisma.staff.updateMany({ where: { id, userId: null }, data: { roleId } });
    if (!result.count) throw new HttpError(409, "Employee directory entry changed. Refresh the list.");
  } else {
    const result = await prisma.resident.updateMany({ where: { id, userId: null }, data: { roleId } });
    if (!result.count) throw new HttpError(409, "Resident directory entry changed. Refresh the list.");
  }
  return NextResponse.json({ id });
});
