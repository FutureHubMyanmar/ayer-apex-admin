import { NextResponse } from "next/server";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { notificationsFor } from "@/lib/server/mobile-notifications";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => NextResponse.json(await notificationsFor(await requireResident(req))));
