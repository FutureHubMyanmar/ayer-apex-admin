import { NextResponse } from "next/server";
import { publicBranding } from "@/lib/branding";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await prisma.setting.findUnique({ where: { key: "company-profile" }, select: { value: true } });
  return NextResponse.json(publicBranding(profile?.value), { headers: { "Cache-Control": "no-store" } });
}
