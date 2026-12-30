import { prisma } from "@/lib/prisma";
import { summarizeRecords, type SummaryDelegate } from "@/lib/server/dashboard-summary";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const keys = ["company-profile", "condo-info", "currency-tax", "notification-settings", "unit-status-colors"];

export const GET = handle(async (req: Request) => {
  await requireModuleSession("settings");
  // Counts only: never return SMTP, push or other private setting values.
  return Response.json(await summarizeRecords(prisma.setting as unknown as SummaryDelegate, {
    where: { key: { in: keys } },
    dateField: "updatedAt",
    activity: "updated",
    trend: new URL(req.url).searchParams.get("trend") === "1",
  }), { headers: { "Cache-Control": "private, no-store" } });
});
