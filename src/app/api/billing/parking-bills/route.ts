import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appDayjs } from "@/lib/date-time";
import { getFormatCtx } from "@/lib/server/crud";
import { money } from "@/lib/server/format";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const params = z.object({
  id: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(5),
  start: z.string().date().optional(),
  end: z.string().date().optional(),
  sort: z.enum(["code", "plateNumber", "recordedBy", "amount", "date", "status"]).default("date"),
  direction: z.enum(["asc", "desc"]).default("desc"),
});

export const GET = handle(async (req: Request) => {
  const session = await requireModuleSession("billing");
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "Billing access required");
  const input = params.parse(Object.fromEntries(new URL(req.url).searchParams));
  const where: Prisma.ParkingFeeWhereInput = { type: "Parking Task" };
  if (input.id) where.id = input.id;
  if (input.q) where.OR = ["code", "plateNumber", "recordedBy", "status"].map(field => ({
    [field]: { contains: input.q, mode: "insensitive" },
  }));
  if (input.start || input.end) where.date = {
    gte: input.start ? appDayjs(input.start).startOf("day").toDate() : undefined,
    lt: input.end ? appDayjs(input.end).startOf("day").add(1, "day").toDate() : undefined,
  };
  const [records, total, ctx] = await Promise.all([
    prisma.parkingFee.findMany({
      where, skip: (input.page - 1) * input.size, take: input.size,
      orderBy: [{ [input.sort]: input.direction }, { id: "desc" }],
      include: {
        vehicle: { select: { ownerName: true, role: true, unit: { select: { unitNumber: true } } } },
        slot: { select: { code: true } },
        workOrder: { select: { code: true, parking: { select: { code: true } } } },
      },
    }),
    prisma.parkingFee.count({ where }),
    getFormatCtx(),
  ]);
  if (input.id && !records.length) throw new HttpError(404, "Parking bill not found");
  return Response.json({
    total,
    rows: records.map(record => ({
      id: record.id, code: record.code, plateNumber: record.plateNumber, recordedBy: record.recordedBy,
      amount: money(record.amount, ctx), date: appDayjs(record.date).format("YYYY-MM-DD HH:mm"),
      arrivedAt: record.arrivedAt ? appDayjs(record.arrivedAt).format("YYYY-MM-DD HH:mm") : null,
      status: record.status, owner: record.vehicle?.ownerName, vehicleType: record.vehicle?.role,
      unit: record.vehicle?.unit?.unitNumber, slot: record.slot?.code,
      taskCode: record.workOrder?.code, arrivalCode: record.workOrder?.parking?.code,
    })),
  });
});
