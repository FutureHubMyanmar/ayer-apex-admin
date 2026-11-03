import { NextResponse } from "next/server";
import { clientIp, handle, requireSession } from "@/lib/server/session";
import { deleteRecord, getRecord, getResource, updateRecord } from "@/lib/server/crud";
import { writeAccessLog } from "@/lib/server/access-log";

type Ctx = { params: { resource: string; id: string } };

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const session = await requireSession();
  return NextResponse.json(await getRecord(getResource(params.resource), params.id, session));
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
