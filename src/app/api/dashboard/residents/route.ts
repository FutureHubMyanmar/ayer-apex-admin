import { handle, requireSession } from "@/lib/server/session";
import { residentOverview } from "@/lib/server/resident-overview";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  const data = await residentOverview(session,Object.fromEntries(new URL(request.url).searchParams));
  return Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
});
