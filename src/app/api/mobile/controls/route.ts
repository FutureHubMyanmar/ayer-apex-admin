import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { setCoilAndVerify } from "@/lib/server/modbus-service";
import { HttpError } from "@/lib/server/session";
import { z } from "zod";

// ── GET /api/mobile/controls ─────────────────────────────────────────────────
// Returns all controllers + devices that belong to the resident's unit.

export async function GET(req: Request) {
  try {
    const resident = await requireResident(req);
    const unitId = requireUnit(resident);

    const controllers = await prisma.modbusController.findMany({
      where: { condoUnitId: unitId, status: "Active" },
      include: {
        devices: {
          where: { status: "Active" },
          orderBy: { coilAddress: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ controllers });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[controls GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ── POST /api/mobile/controls ────────────────────────────────────────────────
// Body: { deviceId: string, on: boolean, requestId?: string }
// Safe execution: FC05 Write Single Coil + FC01 Read Back Coil Verification

const schema = z.object({
  deviceId: z.string().min(1),
  on: z.boolean(),
  requestId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const resident = await requireResident(req);
    const unitId = requireUnit(resident);

    const body = schema.parse(await req.json());

    // 1. Idempotency check: if requestId already succeeded recently, return existing result
    if (body.requestId) {
      const existing = await prisma.modbusCommandLog.findFirst({
        where: { requestId: body.requestId, deviceId: body.deviceId },
        orderBy: { executedAt: "desc" },
      });
      if (existing && existing.result === "succeeded") {
        return NextResponse.json({
          status: "succeeded",
          desiredState: existing.command,
          reportedState: existing.command,
          logId: existing.id,
        });
      }
    }

    // 2. Load device + controller, verify resident unit ownership
    const device = await prisma.modbusDevice.findUnique({
      where: { id: body.deviceId },
      include: { controller: true },
    });

    if (!device || device.status !== "Active") {
      throw new HttpError(404, "Device not found");
    }
    if (device.controller.condoUnitId !== unitId) {
      throw new HttpError(403, "You do not have access to this device");
    }
    if (device.controller.status !== "Active") {
      throw new HttpError(422, "Controller is offline or inactive");
    }

    // 3. Update desired state in DB before sending command
    await prisma.modbusDevice.update({
      where: { id: device.id },
      data: { desiredState: body.on },
    });

    // 4. Send Modbus Command (FC 05 Write Single Coil + FC 01 Read Back Verify)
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

    // 5. Persist audit log
    const log = await prisma.modbusCommandLog.create({
      data: {
        controllerId: device.controller.id,
        deviceId: device.id,
        residentId: resident.id,
        requestId: body.requestId ?? null,
        command: body.on,
        result: execResult.status,
        errorMessage: execResult.error ?? null,
      },
    });

    // 6. Update reported state in DB upon confirmed verification
    if (execResult.status === "succeeded" && execResult.actualState !== undefined) {
      await prisma.modbusDevice.update({
        where: { id: device.id },
        data: {
          reportedState: execResult.actualState,
          state: execResult.actualState,
        },
      });

      // Update controller last seen timestamp
      await prisma.modbusController.update({
        where: { id: device.controller.id },
        data: { lastSeenAt: new Date() },
      });
    }

    if (execResult.status !== "succeeded") {
      return NextResponse.json(
        {
          status: execResult.status,
          desiredState: body.on,
          reportedState: execResult.actualState ?? device.reportedState,
          error: execResult.error ?? `Command status: ${execResult.status}`,
          logId: log.id,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: "succeeded",
      desiredState: body.on,
      reportedState: execResult.actualState,
      logId: log.id,
    });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof z.ZodError) return NextResponse.json({ error: err.errors[0]?.message ?? "Invalid input" }, { status: 400 });
    console.error("[controls POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
