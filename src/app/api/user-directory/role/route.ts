import { assertPageAction } from "@/lib/server/page-action-access";
import { z } from "zod";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";

export const GET = handle(async (request: Request) => {
  const session = await requireModuleSession("users");
  assertPageAction(session, "users", "edit");
  assertCan(getResource("users"), session, "write");
  const { source, id } = z.object({ source: z.enum(["staff", "residents"]), id: z.string().min(1) })
    .parse(Object.fromEntries(new URL(request.url).searchParams));
  const query = { where: { id, userId: null }, select: { name: true, roleId: true } };
  const row = source === "staff" ? await prisma.staff.findFirst(query) : await prisma.resident.findFirst(query);
  if (!row) throw new HttpError(404, "Directory entry unavailable.");
  return NextResponse.json(row);
});

export const PATCH = handle(async (request: Request) => {
  const session = await requireModuleSession("users");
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
