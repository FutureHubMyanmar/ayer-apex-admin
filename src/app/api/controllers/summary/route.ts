import { prisma } from "@/lib/prisma";
import { summarizeRecords, type SummaryDelegate } from "@/lib/server/dashboard-summary";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

// Database-only: opening a dashboard must never send a command to real hardware.
export const GET = handle(async (req: Request) => {
  await requireSession();
  return Response.json(await summarizeRecords(prisma.modbusController as unknown as SummaryDelegate, {
    where: {},
    dateField: "createdAt",
    statusField: "status",
    trend: new URL(req.url).searchParams.get("trend") === "1",
  }), { headers: { "Cache-Control": "private, no-store" } });
});
