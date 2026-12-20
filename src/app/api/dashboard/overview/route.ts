import { executiveOverview } from "@/lib/server/executive-overview";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  const data = await executiveOverview(session, Object.fromEntries(new URL(request.url).searchParams));
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
});
