import { NextResponse } from "next/server";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { unitBills } from "@/lib/server/mobile-bills";
import { mobilePage, mobilePageOptions } from "@/lib/server/mobile-pagination";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const page = mobilePageOptions(new URL(req.url).searchParams);
  const data = await unitBills(requireUnit(resident),resident);
  if (!page) return NextResponse.json(data);

  const bills = data.bills;
  const kinds: Record<string, string> = {
    utilities: "utility-bill",
    maintenance: "maintenance-fee",
    invoices: "invoice",
  };
  const payable = bills.filter(bill => bill.status === "Unpaid" || bill.status === "Overdue");
  const filtered = page.filter === "all" ? bills
    : page.filter === "payable" ? payable
    : bills.filter(bill => bill.kind === kinds[page.filter]);
  return NextResponse.json({
    ...mobilePage(filtered, page, bill => `${bill.kind}:${bill.id}`),
    summary: {
      total: bills.length,
      unpaid: payable.length,
      latestCharge: bills[0]?.amountText,
      latestCycle: bills[0]?.period,
      totalDueText: data.totalDueText,
    },
  });
});
