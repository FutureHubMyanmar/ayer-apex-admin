import { handle, requireModuleSession } from "@/lib/server/session";
import { propertyOverview } from "@/lib/server/property-overview";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireModuleSession("property");
  const data = await propertyOverview(session, Object.fromEntries(new URL(request.url).searchParams));
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
});
