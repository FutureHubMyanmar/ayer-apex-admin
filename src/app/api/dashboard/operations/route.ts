import { handle, requireSession } from "@/lib/server/session";
import { operationsOverview } from "@/lib/server/operations-overview";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  const params = new URL(request.url).searchParams;
  const kind = z.enum(["maintenance","visitors"]).parse(params.get("kind"));
  const data = await operationsOverview(session,kind,Object.fromEntries(params));
  return Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
});
