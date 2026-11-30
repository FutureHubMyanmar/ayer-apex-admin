import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { clientIp } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { z } from "zod";

export const dynamic = "force-dynamic";

const listParams = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  resident: z.enum(["Yes", "No"]).optional(),
  tab: z.enum(["Resident", "Visitor"]).optional(),
  vehicle: z.string().trim().min(1).max(100).optional(),
  charger: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["Charging", "Completed", "Cancelled"]).optional(),
  sort: z.enum(["chargingNo", "resident", "vehicleNo", "chargerNo", "energy", "amount"]).optional(),
  direction: z.enum(["asc", "desc"]).default("asc"),
});

export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const searchParams = new URL(request.url).searchParams;
  if (searchParams.get("metadata") === "1") {
    const [residentCounts, vehicles, chargers] = await Promise.all([
      prisma.evChargingBill.groupBy({ by: ["resident"], _count: { _all: true } }),
      prisma.evChargingBill.groupBy({ by: ["vehicleNo"], orderBy: { vehicleNo: "asc" } }),
      prisma.evChargingBill.groupBy({ by: ["chargerNo"], orderBy: { chargerNo: "asc" } }),
    ]);
    const resident = residentCounts.find((entry) => entry.resident)?._count._all ?? 0;
    const visitor = residentCounts.find((entry) => !entry.resident)?._count._all ?? 0;
    return NextResponse.json({ counts: { resident, visitor, all: resident + visitor }, vehicles: vehicles.map((v) => v.vehicleNo), chargers: chargers.map((v) => v.chargerNo) });
  }
  const params = listParams.parse(Object.fromEntries(searchParams));
  const where = {
    ...(params.resident ? { resident: params.resident === "Yes" } : {}),
    ...(params.tab ? { AND: [{ resident: params.tab === "Resident" }] } : {}),
    ...(params.vehicle ? { vehicleNo: params.vehicle } : {}),
    ...(params.charger ? { chargerNo: params.charger } : {}),
    ...(params.status ? { status: params.status } : {}),
  };
  const pageSize = 25;
  const [bills, total] = await Promise.all([
    prisma.evChargingBill.findMany({
      where,
      select: { id: true, chargingNo: true, resident: true, vehicleNo: true, chargerNo: true, energy: true, amount: true, status: true },
      orderBy: params.sort ? [{ [params.sort]: params.direction }, { id: "asc" }] : [{ startTime: "desc" }, { id: "asc" }],
      skip: (params.page - 1) * pageSize, take: pageSize,
    }),
    prisma.evChargingBill.count({ where }),
  ]);
  return NextResponse.json({ records: bills.map((bill) => ({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) })), total, pageSize });
});

const createBillSchema = z.object({
  chargingNo: z.string().trim().min(1).max(100),
  resident: z.boolean(),
  vehicleNo: z.string().trim().min(1).max(100),
  chargerNo: z.string().trim().min(1).max(100),
  startTime: z.string().datetime({ offset: true }),
  endTime: z.string().datetime({ offset: true }).nullable(),
  energy: z.number().finite().min(0).max(99999999999.999).multipleOf(0.001),
  amount: z.number().finite().min(0).max(999999999999.99).multipleOf(0.01),
  paymentMethod: z.enum(["AYA Pay", "Cash", "Banking"]).default("AYA Pay"),
  status: z.enum(["Charging", "Completed", "Cancelled"]),
}).refine((bill) => !bill.endTime || new Date(bill.endTime) >= new Date(bill.startTime), {
  message: "End time must be after start time", path: ["endTime"],
});

export const POST = handle(async (request: Request) => {
  const session = await requireSession();
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const input = createBillSchema.parse(await request.json());
  const bill = await prisma.evChargingBill.create({ data: {
    ...input, startTime: new Date(input.startTime), endTime: input.endTime ? new Date(input.endTime) : null,
  } });
  await writeAccessLog(session.user.name ?? "Unknown", `Created EV charging bill ${bill.chargingNo}`, clientIp(request));
  return NextResponse.json({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) }, { status: 201 });
});
