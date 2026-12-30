import { prisma } from "@/lib/prisma";
import { summarizeRecords, type SummaryDelegate } from "@/lib/server/dashboard-summary";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

// Database-only: opening a dashboard must never send a command to real hardware.
export const GET = handle(async (req: Request) => {
  await requireModuleSession("settings");
  return Response.json(await summarizeRecords(prisma.aquaraHub as unknown as SummaryDelegate, {
    where: {},
    dateField: "createdAt",
    statusField: "status",
    trend: new URL(req.url).searchParams.get("trend") === "1",
  }), { headers: { "Cache-Control": "private, no-store" } });
});
