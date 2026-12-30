import { assertCan, getResource } from "@/lib/server/crud";
import { pageActionCatalog, pageActionGrants } from "@/lib/server/page-action-catalog";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const GET = handle(async (request: Request) => {
  assertCan(getResource("roles"), await requireModuleSession("users"), "read");
  const role = new URL(request.url).searchParams.get("role")?.trim() ?? "";
  return Response.json({ pages: pageActionCatalog(), rules: pageActionGrants(role) });
});
