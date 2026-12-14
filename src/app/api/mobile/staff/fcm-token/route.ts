import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireServiceStaff } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const { staff } = await requireServiceStaff(req);
  const body = await req.json().catch(() => ({}));
  const fcmToken = typeof body?.fcmToken === "string" ? body.fcmToken.trim() : "";

  if (!fcmToken) {
    return NextResponse.json({ error: "fcmToken required" }, { status: 400 });
  }

  const key = `staff_fcm_${staff.id}`;
  const platform = typeof body.platform === "string" && body.platform.trim() ? body.platform.trim() : "android";
  await prisma.$transaction(async tx => {
  await tx.staffFcmToken.upsert({ where: { staffId: staff.id }, create: { staffId: staff.id, token: fcmToken, platform }, update: { token: fcmToken, platform } });
  await tx.setting.upsert({
    where: { key },
    create: {
      key,
      value: {
        staffId: staff.id,
        staffCode: staff.code,
        staffName: staff.name,
        token: fcmToken,
        platform,
        updatedAt: new Date().toISOString(),
      },
    },
    update: {
      value: {
        staffId: staff.id,
        staffCode: staff.code,
        staffName: staff.name,
        token: fcmToken,
        platform,
        updatedAt: new Date().toISOString(),
      },
    },
  });
  });

  return NextResponse.json({ ok: true, message: "FCM token registered" });
});

