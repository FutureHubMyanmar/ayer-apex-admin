import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";
import { setCoilAndVerify } from "@/lib/server/modbus-service";
import { z } from "zod";

const testSchema = z.object({
  deviceId: z.string().min(1),
  on: z.boolean(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await requireSession();

    const body = testSchema.parse(await req.json());

    const device = await prisma.modbusDevice.findUnique({
      where: { id: body.deviceId, controllerId: params.id },
      include: { controller: true },
    });

    if (!device) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    const execResult = await setCoilAndVerify(
      {
        id: device.controller.id,
        ip: device.controller.ip,
        port: device.controller.port,
        unitId: device.controller.unitId,
      },
      { id: device.id, coilAddress: device.coilAddress },
      body.on
    );

    // Save audit log with admin user
    await prisma.modbusCommandLog.create({
      data: {
        controllerId: device.controller.id,
        deviceId: device.id,
        residentId: null,
        requestId: `admin-test-${Date.now()}`,
        command: body.on,
        result: execResult.status,
        errorMessage: execResult.error ? `[Admin: ${session.user?.name ?? 'Admin'}] ${execResult.error}` : null,
      },
    });

    if (execResult.status === "succeeded" && execResult.actualState !== undefined) {
      await prisma.modbusDevice.update({
        where: { id: device.id },
        data: {
          reportedState: execResult.actualState,
          desiredState: execResult.actualState,
          state: execResult.actualState,
        },
      });

      await prisma.modbusController.update({
        where: { id: device.controller.id },
        data: { lastSeenAt: new Date() },
      });
    }

    return NextResponse.json({
      status: execResult.status,
      requestedState: body.on,
      actualState: execResult.actualState,
      error: execResult.error,
    });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.errors[0]?.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

