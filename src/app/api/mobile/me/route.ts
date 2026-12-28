import { NextResponse } from "next/server";
import { handle } from "@/lib/server/session";
import { profileOf, requireResident } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => NextResponse.json(await profileOf(await requireResident(req))));
