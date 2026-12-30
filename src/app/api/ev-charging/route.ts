import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { clientIp } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { evChargingBillSchema } from "@/lib/server/ev-charging-schema";

export const dynamic = "force-dynamic";

const listParams = z.object({
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  resident: z.enum(["Yes", "No"]).optional(),
  tab: z.enum(["Resident", "Visitor"]).optional(),
  vehicle: z.string().trim().min(1).max(100).optional(),
  charger: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["Charging", "Completed", "Cancelled"]).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(["chargingNo", "resident", "vehicleNo", "chargerNo", "energy", "amount"]).optional(),
  direction: z.enum(["asc", "desc"]).default("asc"),
});

export const GET = handle(async (request: Request) => {
  const session = await requireModuleSession("billing");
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
  if (params.startDate && params.endDate && params.startDate > params.endDate) {
    throw new HttpError(400, "Start date must be on or before end date");
  }
  const where = {
    startTime: {
      gte: params.startDate ? appDayjs(params.startDate).toDate() : undefined,
      lt: params.endDate ? appDayjs(params.endDate).add(1, "day").toDate() : undefined,
    },
    ...(params.resident ? { resident: params.resident === "Yes" } : {}),
    ...(params.tab ? { AND: [{ resident: params.tab === "Resident" }] } : {}),
    ...(params.vehicle ? { vehicleNo: params.vehicle } : {}),
    ...(params.charger ? { chargerNo: params.charger } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.search ? { OR: ["chargingNo", "vehicleNo", "chargerNo"].map((field) => ({ [field]: { contains: params.search, mode: "insensitive" as const } })) } : {}),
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

export const POST = handle(async (request: Request) => {
  const session = await requireModuleSession("billing");
  assertPageAction(session, "ev-charging", "create");
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const body = await request.json();
  const input = evChargingBillSchema.parse({ ...body, paymentMethod: body.paymentMethod === undefined ? "AYA Pay" : body.paymentMethod });
  const bill = await prisma.evChargingBill.create({ data: {
    ...input, startTime: new Date(input.startTime), endTime: input.endTime ? new Date(input.endTime) : null,
  } });
  await writeAccessLog(session.user.name ?? "Unknown", `Created EV charging bill ${bill.chargingNo}`, clientIp(request));
  return NextResponse.json({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) }, { status: 201 });
});
