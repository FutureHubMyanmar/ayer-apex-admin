import { NextResponse } from "next/server";
import { unchangedVisitorValidity, visitorPassCreateSchema, visitorPassDraftFromRecord } from "@/lib/admin-ui/visitor-pass-create";
import { prisma } from "@/lib/prisma";
import { writeAccessLog } from "@/lib/server/access-log";
import { assertCan, getRecord, getResource, updateRecord } from "@/lib/server/crud";
import { clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const PATCH = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("visitors");
  const resource = getResource("visitor-passes");
  assertCan(resource, session, "write");
  const current = await getRecord(resource, params.id, session);
  const original = visitorPassDraftFromRecord(current._raw as Record<string, unknown>);
  const input = visitorPassCreateSchema(undefined, true, original).parse(await req.json());
  const unit = await prisma.unit.findUnique({ where: { id: input.hostUnitId }, select: { id: true } });
  if (!unit) throw new HttpError(400, "Validation failed", { fieldErrors: { hostUnitId: ["hostUnavailable"] } });
  const changes: Partial<typeof input> = { ...input };
  // Keep the original timestamps for unchanged fields, including date-only clients.
  if (unchangedVisitorValidity(input.validFrom, original.validFrom)) delete changes.validFrom;
  if (unchangedVisitorValidity(input.validTo, original.validTo)) delete changes.validTo;
  const row = await updateRecord(resource, params.id, changes, session);
  await writeAccessLog(session.user.name ?? "Unknown", ("Updated visitor-passes " + (row.code ?? "")).trim(), clientIp(req));
  return NextResponse.json(row);
});
