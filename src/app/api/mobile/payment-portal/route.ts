import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { createDemoCheckout, demoPaymentsEnabled } from "@/lib/server/demo-payments";

export const dynamic = "force-dynamic";
const body = z.object({ kind: z.enum(["invoice", "maintenance-fee", "utility-bill"]), billId: z.string().min(1) });

export const GET = handle(async (req: Request) => {
  await requireResident(req);
  return NextResponse.json({ enabled: demoPaymentsEnabled(), demo: true });
});

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const input = body.parse(await req.json());
  return NextResponse.json(await createDemoCheckout(resident, input.kind, input.billId), { status: 201, headers: { "Cache-Control": "no-store" } });
});
