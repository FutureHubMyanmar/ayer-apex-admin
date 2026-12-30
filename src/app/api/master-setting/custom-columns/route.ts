import { z } from "zod";
import { changeCustomColumn } from "@/lib/server/change-custom-column";
import { prisma } from "@/lib/prisma";
import { customColumn } from "@/lib/custom-columns";
import { assertPageAction } from "@/lib/server/page-action-access";
import { handle, requireModuleSession, MANAGER_ROLES } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const GET = handle(async () => {
  await requireModuleSession("settings");
  return Response.json(await prisma.customColumn.findMany({ orderBy: { name: "asc" } }));
});
export const POST = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", MANAGER_ROLES);
  assertPageAction(session, "custom-columns", "create");
  const column = customColumn.parse(await req.json());
  return Response.json(await prisma.customColumn.create({ data: column }), { status: 201 });
});

export const PATCH = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", MANAGER_ROLES);
  assertPageAction(session, "custom-columns", "edit");
  const { previous, column } = z.object({ previous: customColumn, column: customColumn }).parse(await req.json());
  return Response.json(await prisma.$transaction(tx => changeCustomColumn(tx, previous, column), { isolationLevel: "Serializable" }));
});

export const DELETE = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", MANAGER_ROLES);
  assertPageAction(session, "custom-columns", "delete");
  const previous = customColumn.parse(await req.json());
  await prisma.$transaction(tx => changeCustomColumn(tx, previous, null), { isolationLevel: "Serializable" });
  return new Response(null, { status: 204 });
});
