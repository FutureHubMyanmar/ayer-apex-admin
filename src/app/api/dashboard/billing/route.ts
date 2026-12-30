import { handle, requireModuleSession } from "@/lib/server/session";
import { billingOverview } from "@/lib/server/billing-overview";

export const dynamic = "force-dynamic";
export const GET = handle(async (request:Request)=>{
  const session=await requireModuleSession("billing");
  const data=await billingOverview(session,Object.fromEntries(new URL(request.url).searchParams));
  return Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
});
