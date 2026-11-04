import { NextResponse } from "next/server";
import { handle } from "@/lib/server/session";
import { requireServiceStaff } from "@/lib/server/mobile-auth";
import { getStaffFcmToken, initFirebaseAdmin, sendPushToStaff } from "@/lib/server/push-notification";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const { staff } = await requireServiceStaff(req);

  // 1. Check if staff has registered device token
  const token = await getStaffFcmToken(staff.id);
  if (!token) {
    return NextResponse.json({
      ok: false,
      error: "NO_FCM_TOKEN",
      message: "No device token registered on server for this staff member. Please open the mobile app and log in again to register token.",
      staffId: staff.id,
    }, { status: 400 });
  }

  // 2. Check if Firebase Admin SDK initialized
  const initialized = initFirebaseAdmin();
  if (!initialized) {
    return NextResponse.json({
      ok: false,
      error: "NO_FIREBASE_CREDENTIALS",
      message: "Server is missing 'serviceAccountKey.json' or FIREBASE_SERVICE_ACCOUNT environment variable. Please ensure serviceAccountKey.json is placed on the server.",
      token: token.substring(0, 15) + "...",
    }, { status: 500 });
  }

  // 3. Send test push notification
  try {
    const success = await sendPushToStaff({
      staffId: staff.id,
      title: "🔔 Sky Haven Task Alert (Test)",
      body: `Hello ${staff.name}, push notifications, sound, and vibration are working!`,
      data: {
        type: "TEST_ALERT",
        sentAt: new Date().toISOString(),
      },
    });

    if (success) {
      return NextResponse.json({
        ok: true,
        message: "Push notification successfully dispatched to your device!",
        token: token.substring(0, 15) + "...",
      });
    } else {
      return NextResponse.json({
        ok: false,
        error: "DISPATCH_FAILED",
        message: "Failed to send notification via Firebase Messaging. The token may be expired.",
      }, { status: 500 });
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({
      ok: false,
      error: "PUSH_ERROR",
      message: `Firebase error: ${errorMsg}`,
    }, { status: 500 });
  }
});

