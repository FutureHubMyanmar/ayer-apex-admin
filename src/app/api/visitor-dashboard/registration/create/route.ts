import { NextResponse } from "next/server";
import { visitorPassCreateSchema } from "@/lib/admin-ui/visitor-pass-create";
import { prisma } from "@/lib/prisma";
import { writeAccessLog } from "@/lib/server/access-log";
import { assertCan, createRecord, getResource } from "@/lib/server/crud";
import { clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const session = await requireModuleSession("visitors");
  const resource = getResource("visitor-passes");
  assertCan(resource, session, "write");
  const input = visitorPassCreateSchema().parse(await req.json());
  const unit = await prisma.unit.findUnique({ where: { id: input.hostUnitId }, select: { id: true } });
  if (!unit) {
    throw new HttpError(400, "Validation failed", { fieldErrors: { hostUnitId: ["hostUnavailable"] } });
  }
  const row = await createRecord(resource, input, session);
  await writeAccessLog(session.user.name ?? "Unknown", ("Created visitor-passes " + (row.code ?? "")).trim(), clientIp(req));
  return NextResponse.json(row, { status: 201 });
});
