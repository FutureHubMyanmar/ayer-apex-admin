import { NextResponse } from "next/server";
import { canReportServices } from "@/lib/service-permissions";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { serviceSummary, summaryOptions } from "@/lib/server/service-summary";
import { serviceWorkbook } from "@/lib/server/service-summary-workbook";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  if (!canReportServices(await requireSession())) throw new HttpError(403, "Maintenance reporting permission required");
  const params = new URL(request.url).searchParams;
  const headers = { "Cache-Control": "private, no-store" };
  if (params.get("options") === "1") return NextResponse.json(await summaryOptions(), { headers });

  const report = await serviceSummary(Object.fromEntries(params));
  const { date_from, date_to } = report.period;
  const file = await serviceWorkbook(report);
  return new Response(new Uint8Array(file), { headers: {
    ...headers,
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="service-requests-${date_from}-to-${date_to}.xlsx"`,
  } });
});
