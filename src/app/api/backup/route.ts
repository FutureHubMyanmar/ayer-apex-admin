import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES, clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

/** Prisma delegates in dependency order (parents before children). */
const MODELS = [
  "counter", "setting", "storedFile", "role", "user", "accessLog",
  "unitType", "residentType", "staffType", "documentType", "paymentMethod", "paymentType", "utilityBillType", "requestType",
  "building", "floor", "unit", "facility",
  "resident", "familyMember", "moveRequest",
  "invoice", "invoiceItem", "maintenanceFee", "utilityBill", "lateFee", "payment", "refund", "expense", "financialReport",
  "staff", "technician", "vipIdentity", "maintenanceRequest", "vipVisitor", "visitorImageImport", "parkingArrival", "workOrder", "workOrderAssignee", "notification", "preventiveTask", "complaint",
  "parkingSlot", "vehicle", "guestParking", "parkingFee",
  "visitor", "visitorPass", "delivery", "visitorApproval",
  "amenity", "amenityBooking",
  "announcement", "notice", "broadcast", "feedback",
  "attendance", "shift", "document", "panorama",
] as const;

const db = prisma as any;

export const dynamic = "force-dynamic";

/** Download a full JSON backup of every table. */
export const GET = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", ADMIN_ROLES);
  assertPageAction(session, "backup", "export");
  const data: Record<string, unknown[]> = {};
  for (const model of MODELS) {
    const rows = await db[model].findMany();
    data[model] =
      model === "storedFile" ? rows.map((r: any) => ({ ...r, data: Buffer.from(r.data).toString("base64") })) : rows;
  }
  await writeAccessLog(session.user.name ?? "Unknown", "Downloaded backup", clientIp(req));
  const body = JSON.stringify({ app: "sky-haven", version: 1, exportedAt: appISOString(new Date()), data });
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="ayer-apex-backup-${dayjs().format("YYYYMMDD-HHmm")}.json"`,
    },
  });
});

/** Restore from a backup file. Replaces ALL current data. */
export const POST = handle(async (req: Request) => {
  const session = await requireModuleSession("settings", ADMIN_ROLES);
  assertPageAction(session, "backup", "edit");
  const backup = await req.json().catch(() => null);
  // "sky-heaven" = backups made while the product was briefly named Sky Heaven
  if (!["sky-haven", "sky-heaven"].includes(backup?.app) || !backup?.data) throw new HttpError(400, "This is not an Ayer Apex backup file");

  await prisma.$transaction(
    async (tx: any) => {
      await tx.workOrder.updateMany({ data: { followUpOfId: null } });
      for (const model of [...MODELS].reverse()) await tx[model].deleteMany();
      for (const model of MODELS) {
        let rows = backup.data[model] ?? [];
        if (model === "storedFile") rows = rows.map((r: any) => ({ ...r, data: Buffer.from(r.data, "base64") }));
        if (model === "workOrder") {
          const pending = [...rows];
          const restored = new Set<string>();
          while (pending.length) {
            const ready = pending.filter((r: any) => !r.followUpOfId || restored.has(r.followUpOfId));
            if (!ready.length) throw new HttpError(400, "Invalid task follow-up references in backup");
            await tx.workOrder.createMany({ data: ready });
            for (const row of ready) { restored.add(row.id); pending.splice(pending.indexOf(row), 1); }
          }
        } else if (rows.length) await tx[model].createMany({ data: rows });
      }
    },
    { timeout: 120_000, maxWait: 10_000 }
  );

  await writeAccessLog(session.user.name ?? "Unknown", "Restored backup", clientIp(req));
  return NextResponse.json({ ok: true });
});
