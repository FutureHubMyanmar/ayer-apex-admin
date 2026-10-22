import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";
import { z } from "zod";

const deviceSchema = z.object({
  name: z.string().min(1),
  icon: z.string().default("lightbulb"),
  coilAddress: z.number().int().min(0).max(65535),
  status: z.enum(["Active", "Inactive"]).default("Active"),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    await requireSession();

    const body = deviceSchema.parse(await req.json());
    const code = `DEV-${Date.now()}`;
    const device = await prisma.modbusDevice.create({
      data: { ...body, code, controllerId: params.id },
    });
    return NextResponse.json({ device }, { status: 201 });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
