import fs from "fs";
import path from "path";
import { initializeApp, cert, getApps, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { prisma } from "@/lib/prisma";

let app: App | null = null;

export function initFirebaseAdmin({ quiet = false } = {}): boolean {
  if (app) return true;
  const apps = getApps();
  if (apps.length > 0) {
    app = apps[0];
    return true;
  }

  try {
    // 1. Check if FIREBASE_SERVICE_ACCOUNT environment variable is set
    const envJson = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
    if (envJson) {
      const parsed = JSON.parse(envJson);
      app = initializeApp({
        credential: cert(parsed),
      });
      console.log("[PushNotification] Firebase Admin initialized from FIREBASE_SERVICE_ACCOUNT env");
      return true;
    }

    // 2. Check for serviceAccountKey.json in project root
    const keyPath = path.resolve(process.cwd(), "serviceAccountKey.json");
    if (fs.existsSync(keyPath)) {
      const raw = fs.readFileSync(keyPath, "utf-8");
      const parsed = JSON.parse(raw);
      // An empty local placeholder must not block the alternate key file below.
      if (parsed?.private_key && parsed?.client_email && parsed?.project_id) {
        app = initializeApp({
          credential: cert(parsed),
        });
        console.log("[PushNotification] Firebase Admin initialized from serviceAccountKey.json");
        return true;
      }
    }

    // 3. Check for any json file matching sky-heven-service*.json in project root
    try {
      const files = fs.readdirSync(process.cwd());
      const candidate = files.find((f) => f.startsWith("sky-heven-service") && f.endsWith(".json"));
      if (candidate) {
        const raw = fs.readFileSync(path.resolve(process.cwd(), candidate), "utf-8");
        const parsed = JSON.parse(raw);
        app = initializeApp({
          credential: cert(parsed),
        });
        console.log(`[PushNotification] Firebase Admin initialized from ${candidate}`);
        return true;
      }
    } catch (_) {}

    if (!quiet) console.warn(
      "[PushNotification] No Firebase service account credentials found. " +
      "Place 'serviceAccountKey.json' in the project root or set FIREBASE_SERVICE_ACCOUNT."
    );
    return false;
  } catch (err) {
    if (!quiet) console.error("[PushNotification] Failed to initialize Firebase Admin:", err);
    return false;
  }
}

export async function getStaffFcmToken(staffId: string, _client?: any): Promise<string | null> {
  try {
    const [current, row] = await Promise.all([
      prisma.staffFcmToken.findUnique({ where: { staffId } }),
      prisma.setting.findUnique({ where: { key: `staff_fcm_${staffId}` } }),
    ]);
    const val = row?.value && typeof row.value === "object" && !Array.isArray(row.value) ? row.value as Record<string, unknown> : null;
    const legacy = typeof val?.token === "string" ? val.token : null;
    return legacy && (!current || row!.updatedAt > current.updatedAt) ? legacy : current?.token || legacy || null;
  } catch (e) {
    console.error("[PushNotification] Error fetching FCM token for staff", staffId, e);
    return null;
  }
}

export interface PushOptions {
  staffId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  client?: any;
}

export async function sendPushToStaff(opts: PushOptions): Promise<boolean> {
  const token = await getStaffFcmToken(opts.staffId, opts.client);
  if (!token) {
    console.log(`[PushNotification] Staff ${opts.staffId} has no registered FCM device token`);
    return false;
  }

  const ready = initFirebaseAdmin();
  if (!ready || !app) {
    console.warn("[PushNotification] Push skipped - Firebase Admin credentials not loaded");
    return false;
  }

  try {
    const messaging = getMessaging(app);
    const response = await messaging.send({
      token,
      notification: {
        title: opts.title,
        body: opts.body,
      },
      data: opts.data || {},
      android: {
        priority: "high",
        notification: {
          sound: "default",
          channelId: "service_tasks_v2",
          priority: "max",
          defaultSound: true,
          defaultVibrateTimings: true,
          visibility: opts.data?.type === "VIP_REQUEST_ASSIGNED" ? "private" : "public",
          notificationCount: 1,
        },
      },
    });
    console.log(`[PushNotification] Sent push to staff ${opts.staffId} (${response})`);
    return true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[PushNotification] Error sending to staff ${opts.staffId}:`, msg);
    // If token expired/unregistered, remove it
    if (msg.includes("registration-token-not-registered") || msg.includes("invalid-registration-token")) {
      await prisma.$transaction(async tx => {
        await tx.staffFcmToken.deleteMany({ where: { staffId: opts.staffId, token } });
        await tx.setting.deleteMany({ where: { key: `staff_fcm_${opts.staffId}`, value: { path: ["token"], equals: token } } });
      }).catch(() => {});
    }
    return false;
  }
}

export async function getResidentFcmToken(residentId: string): Promise<string | null> {
  try {
    const row = await prisma.setting.findUnique({
      where: { key: `resident_fcm_${residentId}` },
    });
    if (!row || typeof row.value !== "object" || !row.value) return null;
    const val = row.value as Record<string, unknown>;
    return typeof val.token === "string" && val.token ? val.token : null;
  } catch (e) {
    console.error("[PushNotification] Error fetching FCM token for resident", residentId, e);
    return null;
  }
}

export interface ResidentPushOptions {
  residentId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function sendPushToResident(opts: ResidentPushOptions): Promise<boolean> {
  const token = await getResidentFcmToken(opts.residentId);
  if (!token) {
    console.log(`[PushNotification] Resident ${opts.residentId} has no registered FCM device token`);
    return false;
  }

  const ready = initFirebaseAdmin();
  if (!ready || !app) {
    console.warn("[PushNotification] Push skipped - Firebase Admin credentials not loaded");
    return false;
  }

  try {
    const messaging = getMessaging(app);
    const response = await messaging.send({
      token,
      notification: {
        title: opts.title,
        body: opts.body,
      },
      data: opts.data || {},
      android: {
        priority: "high",
        notification: {
          sound: "default",
          channelId: "service_tasks_v2",
          priority: "max",
          defaultSound: true,
          defaultVibrateTimings: true,
          visibility: "public",
          notificationCount: 1,
        },
      },
    });
    console.log(`[PushNotification] Sent push to resident ${opts.residentId} (${response})`);
    return true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[PushNotification] Error sending to resident ${opts.residentId}:`, msg);
    // If token expired/unregistered, remove it
    if (msg.includes("registration-token-not-registered") || msg.includes("invalid-registration-token")) {
      await prisma.setting.delete({ where: { key: `resident_fcm_${opts.residentId}` } }).catch(() => {});
    }
    return false;
  }
}
