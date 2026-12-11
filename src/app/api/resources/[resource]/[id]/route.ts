import { NextResponse } from "next/server";
import { clientIp, handle, requireSession } from "@/lib/server/session";
import { deleteRecord, getRecord, getResource, updateRecord } from "@/lib/server/crud";
import { writeAccessLog } from "@/lib/server/access-log";
import { prisma } from "@/lib/prisma";

type Ctx = { params: { resource: string; id: string } };

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const row = await getRecord(getResource(params.resource), params.id, session);
  if (params.resource === "maintenance-requests") {
    const tables = await prisma.$queryRaw<{ name: string | null }[]>`SELECT to_regclass('public."VisitorImageImport"')::text AS name`;
    if (!tables[0]?.name) return NextResponse.json(row);
    const images = await prisma.$queryRaw<{ path: string; fileName: string | null }[]>`SELECT "path", "fileName" FROM "VisitorImageImport" WHERE "requestId" = ${params.id}`;
    const image = images[0];
    return NextResponse.json({ ...row, imageFileName: image?.fileName ?? image?.path.split(/[\\/]/).pop() ?? null });
  }
  return NextResponse.json(row);
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const row = await updateRecord(getResource(params.resource), params.id, await req.json(), session);
  await writeAccessLog(session.user.name ?? "Unknown", `Updated ${params.resource} ${row.code ?? ""}`.trim(), clientIp(req));
  return NextResponse.json(row);
});

// Both update methods use the same validation, authorization and access logging.
export const PUT = PATCH;

export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const removed = await deleteRecord(getResource(params.resource), params.id, session);
  await writeAccessLog(session.user.name ?? "Unknown", `Deleted ${params.resource} ${removed.code ?? ""}`.trim(), clientIp(req));
  return NextResponse.json({ ok: true });
});
