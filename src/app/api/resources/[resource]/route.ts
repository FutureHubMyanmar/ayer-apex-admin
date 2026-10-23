import { NextResponse } from "next/server";
import { clientIp, handle, requireSession } from "@/lib/server/session";
import { createRecord, getResource, listRecords } from "@/lib/server/crud";
import { writeAccessLog } from "@/lib/server/access-log";

type Ctx = { params: { resource: string } };

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const def = getResource(params.resource);
  return NextResponse.json(await listRecords(def, new URL(req.url).searchParams, session));
});

export const POST = handle(async (req: Request, { params }: Ctx) => {
  const session = await requireSession();
  const def = getResource(params.resource);
  const row = await createRecord(def, await req.json(), session);
  await writeAccessLog(session.user.name ?? "Unknown", `Created ${params.resource} ${row.code ?? ""}`.trim(), clientIp(req));
  return NextResponse.json(row, { status: 201 });
});
