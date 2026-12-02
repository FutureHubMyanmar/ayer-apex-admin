import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const body = await req.json().catch(() => ({}));
  const fcmToken = typeof body?.fcmToken === "string" ? body.fcmToken.trim() : "";

  if (!fcmToken) {
    return NextResponse.json({ error: "fcmToken required" }, { status: 400 });
  }

  // Store FCM token for this resident in Setting table
  const key = `resident_fcm_${resident.id}`;
  const value = {
    residentId: resident.id,
    unitId: resident.unitId,
    token: fcmToken,
    platform: body.platform || "android",
    updatedAt: new Date().toISOString(),
  };

  await prisma.setting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });

  return NextResponse.json({ ok: true, message: "Resident FCM token registered" });
});
