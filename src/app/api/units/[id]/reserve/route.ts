import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { clientIp, handle, HttpError, requireSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

export const POST = handle(async (req: Request, { params }: { params: { id: string } }) => {
  const session = await requireSession();
  const units = getResource("units");
  assertCan(units, session, "write");
  // Check availability in the write itself, including when two staff book at once.
  const result = await prisma.unit.updateMany({
    where: {
      ...units.where, ...units.whereForSession?.(session),
      id: params.id, status: "Available", residents: { none: { status: "Active" } },
    },
    data: { status: "Reserved" },
  });
  if (!result.count) throw new HttpError(409, "This unit is no longer available.");
  await writeAccessLog(session.user.name ?? "Unknown", `Reserved unit ${params.id}`, clientIp(req));
  return NextResponse.json({ ok: true });
});
