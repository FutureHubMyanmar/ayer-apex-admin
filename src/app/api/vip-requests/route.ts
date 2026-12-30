import { NextResponse } from "next/server";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireModuleSession } from "@/lib/server/session";
import { vipImages, vipPage } from "@/lib/server/vip-list";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const session = await requireModuleSession("visitors");
  assertCan(getResource("maintenance-requests"), session, "read");
  const params = new URL(req.url).searchParams;
  const data = params.has("image") ? await vipImages(session, params.getAll("image")) : await vipPage(session, params);
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
});
