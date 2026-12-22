import { NextResponse } from "next/server";
import { agingDetails } from "@/lib/server/management-aging";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  return NextResponse.json(await agingDetails(session, Object.fromEntries(new URL(request.url).searchParams)));
});
