import { NextResponse } from "next/server";
import { managementReport } from "@/lib/server/management-report";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  const filters = Object.fromEntries(new URL(request.url).searchParams);
  return NextResponse.json(await managementReport(session, filters));
});
