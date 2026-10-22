import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireSession();

    const controller = await prisma.modbusController.findUnique({
      where: { id: params.id },
      include: {
        devices: { orderBy: { coilAddress: "asc" } },
        condoUnit: { select: { id: true, unitNumber: true } },
      },
    });
    if (!controller) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ controller });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    await requireSession();

    const body = await req.json();
    const updateData: any = { ...body };
    if ("condoUnitId" in updateData) {
      updateData.condoUnitId =
        updateData.condoUnitId && String(updateData.condoUnitId).trim() !== ""
          ? updateData.condoUnitId
          : null;
    }
    if ("port" in updateData) {
      updateData.port = Number(updateData.port);
    }
    if ("unitId" in updateData) {
      updateData.unitId = Number(updateData.unitId);
    }

    const controller = await prisma.modbusController.update({
      where: { id: params.id },
      data: updateData,
      include: {
        devices: { orderBy: { coilAddress: "asc" } },
        condoUnit: { select: { id: true, unitNumber: true } },
      },
    });
    return NextResponse.json({ controller });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireSession();

    await prisma.modbusController.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
