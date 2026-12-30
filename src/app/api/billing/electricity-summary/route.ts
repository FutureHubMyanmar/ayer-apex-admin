import { assertCan, getResource } from "@/lib/server/crud";
import { getElectricitySummary } from "@/lib/server/electricity-summary";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireModuleSession("billing");
  assertCan(getResource("utility-bills"), session, "read");
  const scope = new URL(request.url).searchParams.get("scope");
  const data = await getElectricitySummary(new Date(), scope === "sample" || scope === "all" ? scope : undefined);
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
});
