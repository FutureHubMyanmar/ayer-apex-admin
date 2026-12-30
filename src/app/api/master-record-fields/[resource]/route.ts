import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { masterRecordColumns } from "@/lib/server/master-record-fields";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request, context: { params: Promise<{ resource: string }> }) => {
  const params = await context.params;
  const session = await requireSession();
  assertCan(getResource(params.resource), session, "read");
  const selection = new URL(req.url).searchParams.get("selection") ?? "";
  return Response.json(await masterRecordColumns(prisma, params.resource, selection));
});
