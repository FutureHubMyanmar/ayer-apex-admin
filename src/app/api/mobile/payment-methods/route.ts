import { residentModuleRows } from "@/lib/server/native-modules";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

/** Active payment methods with the account residents should transfer to. */
export const GET = handle(async (req: Request) => {
  const resident=await requireResident(req);
  const methods = await prisma.paymentMethod.findMany({ where: { status: "Active", code: { not: "DEMO-PORTAL" } }, orderBy: { name: "asc" } });
  return NextResponse.json((await residentModuleRows("payment-methods",resident,methods,["name","type","account"])).map((m) => ({ id: m.id, name: m.name, type: m.type, account: m.account })));
});
