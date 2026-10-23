import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  await prisma.staff.update({
    where: { id: staff.id },
    data: { mobileLogoutAt: new Date() },
  });
  return NextResponse.json({ ok: true, message: "Staff logged out successfully" });
});
