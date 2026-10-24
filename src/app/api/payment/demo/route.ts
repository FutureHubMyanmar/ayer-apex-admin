import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/session";
import { actOnDemoSession } from "@/lib/server/demo-payments";

export const dynamic = "force-dynamic";
const body = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/), action: z.enum(["view", "otp", "confirm", "cancel"]),
  phone: z.string().max(30).optional(), otp: z.string().max(6).optional(),
});
export const POST = handle(async (req: Request) => {
  const { token, action, ...input } = body.parse(await req.json());
  return NextResponse.json(await actOnDemoSession(token, action, input), { headers: { "Cache-Control": "no-store" } });
});
