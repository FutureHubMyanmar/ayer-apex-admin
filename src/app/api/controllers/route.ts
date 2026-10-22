import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1),
  ip: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(502),
  unitId: z.number().int().min(1).max(247).default(1),
  condoUnitId: z.string().nullable().optional(),
  status: z.enum(["Active", "Inactive"]).default("Active"),
});

export async function GET(req: Request) {
  try {
    await requireSession();

    const [controllers, units] = await Promise.all([
      prisma.modbusController.findMany({
        include: {
          devices: { orderBy: { coilAddress: "asc" } },
          condoUnit: { select: { id: true, unitNumber: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.unit.findMany({
        select: {
          id: true,
          unitNumber: true,
          building: { select: { name: true } },
          floor: { select: { name: true } },
        },
        orderBy: { unitNumber: "asc" },
      }),
    ]);

    return NextResponse.json({ controllers, units });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireSession();

    const raw = await req.json();
    const body = createSchema.parse(raw);
    const code = `CTRL-${Date.now()}`;
    const controller = await prisma.modbusController.create({
      data: {
        name: body.name,
        ip: body.ip,
        port: body.port,
        unitId: body.unitId,
        condoUnitId: body.condoUnitId && body.condoUnitId.trim() !== "" ? body.condoUnitId : null,
        status: body.status,
        code,
      },
      include: {
        devices: true,
        condoUnit: { select: { id: true, unitNumber: true } },
      },
    });
    return NextResponse.json({ controller }, { status: 201 });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
