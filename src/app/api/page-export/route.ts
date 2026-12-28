import { nativeScope } from "@/lib/server/native-modules";
import { assertPageAction } from "@/lib/server/page-action-access";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { pageActionCatalog } from "@/lib/server/page-action-catalog";

export const dynamic = "force-dynamic";
export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  const resource = new URL(request.url).searchParams.get("resource") ?? "";
  if (!Object.hasOwn(pageActionCatalog(), resource)) throw new HttpError(404, "Unknown export");
  assertPageAction(session, resource, "export");
  const scope=await nativeScope(resource,session);
  if (scope) throw new HttpError(409, "Open the configured module to export its current authorized rows.");
  return Response.json({ allowed: true });
});
