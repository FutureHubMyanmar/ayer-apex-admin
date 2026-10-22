import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";
import { z } from "zod";

const updateDeviceSchema = z.object({
  name: z.string().min(1).optional(),
  icon: z.string().optional(),
  coilAddress: z.number().int().min(0).max(65535).optional(),
  status: z.enum(["Active", "Inactive"]).optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: { id: string; deviceId: string } }
) {
  try {
    await requireSession();

    const body = updateDeviceSchema.parse(await req.json());
    const device = await prisma.modbusDevice.update({
      where: { id: params.deviceId, controllerId: params.id },
      data: body,
    });
    return NextResponse.json({ device });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string; deviceId: string } }
) {
  try {
    await requireSession();

    await prisma.modbusDevice.delete({
      where: { id: params.deviceId, controllerId: params.id },
    });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

