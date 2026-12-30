import { reportModuleWhere } from "@/lib/server/native-modules";
import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { canReportServices } from "@/lib/service-permissions";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { serviceSummary, summaryOptions } from "@/lib/server/service-summary";
import { prisma } from "@/lib/prisma";
import { publicBranding } from "@/lib/branding";
import { serviceWorkbook } from "@/lib/server/service-summary-workbook";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireModuleSession("reports");
  assertPageAction(session, "service-reports", "export");
  assertPageAction(session, "maintenance-requests", "export");
  if (!canReportServices(session)) throw new HttpError(403, "Maintenance reporting permission required");
  const params = new URL(request.url).searchParams;
  const headers = { "Cache-Control": "private, no-store" };
  const [buildings,units]=await Promise.all([reportModuleWhere("buildings",session,["name"],true),reportModuleWhere("units",session,["building-id"],true)]);
  const requests=await reportModuleWhere("maintenance-requests",session,["category","description","date","cost"],true);
  const scope={requests:requests.id?.in,buildings:buildings.id?.in, units:units.id?.in};
  if (params.get("options") === "1") return NextResponse.json(await summaryOptions(scope), { headers });

  const report = await serviceSummary(Object.fromEntries(params),scope);
  const { date_from, date_to } = report.period;
  const profile = await prisma.setting.findUnique({ where: { key: "company-profile" } });
  const file = await serviceWorkbook(report, publicBranding(profile?.value));
  return new Response(new Uint8Array(file), { headers: {
    ...headers,
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="service-requests-${date_from}-to-${date_to}.xlsx"`,
  } });
});
