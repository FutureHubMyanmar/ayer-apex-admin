import { invoiceListCharges } from "./invoice-list-charges";
import { Prisma } from "@prisma/client";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { getFormatCtx } from "@/lib/server/crud";
import { money } from "@/lib/server/format";
import { DEMO_UTILITY_BILL_PREFIX, type UtilityBillScope } from "@/lib/utility-bills";

dayjs.extend(customParseFormat);

// Existing forms use a month name while the seed stores an ISO month.
const monthFormats = ["YYYY-MM", "MMMM YYYY", "MMM YYYY", "MM/YYYY", "M/YYYY"];
const electricityBills: Prisma.UtilityBillWhereInput = {
  type: { is: { name: { equals: "Electricity", mode: "insensitive" } } },
};
const sampleCodes = { startsWith: DEMO_UTILITY_BILL_PREFIX };

export async function getElectricitySummary(now = new Date(), requestedScope?: UtilityBillScope) {
  const latestSample = requestedScope === "all" ? null : await prisma.utilityBill.findFirst({
    where: { ...electricityBills, code: sampleCodes },
    select: { month: true },
    orderBy: { createdAt: "desc" },
  });
  const scope = requestedScope ?? (latestSample ? "sample" : "all");
  const sampleMonth = latestSample && dayjs(latestSample.month.trim(), monthFormats, "en", true);
  const period = sampleMonth?.isValid() ? appDayjs(`${sampleMonth.format("YYYY-MM")}-01`) : appDayjs(now);
  const billingMonths = monthFormats.map((format) => period.format(format));
  const [bills, format, charges] = await Promise.all([
    prisma.utilityBill.findMany({
      where: {
        ...electricityBills,
        month: { in: billingMonths, mode: "insensitive" },
        status: { not: "Cancelled", mode: "insensitive" },
        ...(scope === "sample" ? { code: sampleCodes } : {}),
      },
      select: { amount: true, reading: true, type: { select: { unit: true } } },
    }),
    getFormatCtx(),
    scope === "all" ? invoiceListCharges(prisma, "utility-bills", {
      issueDate: { gte: period.startOf("month").toDate(), lt: period.startOf("month").add(1, "month").toDate() },
    }) : [],
  ]);

  for (const charge of charges) {
    // Invoice quantities are not verified meter readings.
    if (charge.type?.name.toLowerCase() === "electricity") {
      bills.push({ amount: charge.amount, reading: null, type: null });
    }
  }
  let total = new Prisma.Decimal(0);
  let energyKwh = 0;
  let readingCount = 0;
  for (const bill of bills) {
    total = total.add(bill.amount);
    const reading = bill.reading;
    if (bill.type?.unit?.trim().toLowerCase() !== "kwh" || reading === null || !Number.isFinite(reading) || reading < 0) continue;
    energyKwh += reading;
    readingCount += 1;
  }
  const monthHours = period.daysInMonth() * 24;

  return {
    scope,
    power: {
      averageKw: readingCount ? energyKwh / monthHours : null,
      energyKwh: readingCount ? energyKwh : null,
      hours: monthHours,
      readingCount,
    },
    billing: {
      month: period.format("YYYY-MM"),
      count: bills.length,
      amount: bills.length ? total.toNumber() : null,
      formattedAmount: bills.length ? money(total, format) : null,
    },
  };
}

export type ElectricitySummary = Awaited<ReturnType<typeof getElectricitySummary>>;
