import { employeeRoleWhere } from "@/lib/server/employee-role";
import { createVipVisit, vipStaffTypes } from "./vip-visit";
import { readdir, stat, readFile, lstat } from "node:fs/promises";
import path from "node:path";
import { appDayjs, formatAppTime } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { rolePermissions } from "@/lib/service-permissions";

import { parkingPlate, recognitionKey, visitorNameFromImage, type RecognitionSource } from "./vip-recognition";

type Source = {
  folder: string;
  kind: RecognitionSource | "legacy" | "ztech" | "lpr" | "face-image" | "lpr-image" | "parking";
  localDrop?: boolean;
  since?: string;
  notificationTitle?: string;
  webTitle?: string;
};
export function configuredSources(): Source[] {
  const sources: Source[] = [];
  const seen = new Set<string>();
  function add(folder: string | undefined, kind: Source["kind"], localDrop = false, options?: Pick<Source, "since" | "notificationTitle" | "webTitle">) {
    const dir = folder?.trim();
    if (!dir || dir.toLowerCase() === "null") return;
    const resolved = path.resolve(dir);
    const dedupeKey = `${kind}:${resolved.toLowerCase()}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    sources.push({ folder: resolved, kind, localDrop, ...options });
  }
  // These two folders contain preselected VIP events, including unnamed captures.
  add(process.env.VIP_FACE_IMAGE_FOLDER, "face-image", false, { webTitle: "Visitor" });
  add(process.env.VIP_LPR_IMAGE_FOLDER, "lpr-image", false, { webTitle: "VIP Car" });
  if (!sources.length) {
    add(process.env.VIP_FACE_FOLDER, "face");
    add(process.env.VIP_ALPR_FOLDER, "alpr");
    add(process.env.VIP_LPR_FOLDER, "lpr");
    const ztech = process.env.ZTECH_VIP_FOLDER?.trim();
    if (ztech && path.basename(path.resolve(ztech)).toUpperCase() === "VIP") add(ztech, "ztech");
    if (!sources.length) add(process.env.VISITOR_IMAGE_FOLDER, "legacy");
  }
  // Also watch local drop folders (ftp/VIP and ftp/LPR) so manual or local-FTP VIP photos
  // keep working even when a remote camera SMB share is unreachable (e.g. behind VPN).
  add(path.join(process.cwd(), "ftp", "VIP"), "face-image", true);
  add(path.join(process.cwd(), "ftp", "LPR"), "lpr-image", true);
  add(path.join(process.cwd(), "ftp", "LPR", "Allowlist"), "parking", true);
  add(process.env.VIP_LPR_IMAGE_ALLOWED_FOLDER, "parking");
  // Both VIP and Allowlist use the same Parking workflow, with independent cutoffs.
  const vipSince = process.env.VIP_LPR_IMAGE_VIP_SINCE?.trim() || process.env.VIP_LPR_IMAGE_VIO_SINCE?.trim() || "";
  const vipOptions = { since: vipSince, notificationTitle: "VIP · Pending" };
  add(path.join(process.cwd(), "ftp", "LPR", "VIP"), "parking", true, vipOptions);
  add(process.env.VIP_LPR_IMAGE_VIP_FOLDER, "parking", false, vipOptions);
  return sources;
}
const visitorImageName = /^VIP\d{16}\.png$/i;
const globalWatcher = globalThis as typeof globalThis & { visitorImageWatcher?: boolean };

function isImage(file: string, bytes: Buffer) {
  if (/\.jpe?g$/i.test(file)) return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
}

export function startVisitorImageWatcher() {
  const sources = configuredSources();
  if (!sources.length) return;
  if (globalWatcher.visitorImageWatcher) return;
  globalWatcher.visitorImageWatcher = true;
  const scan = createVisitorScanner(sources);
  void scan();
  setInterval(() => void scan(), 2000).unref();
}

export function createVisitorScanner(sources: Source[], db = prisma) {
  let running = false;
  let failures = 0;
  const unavailable = new Set<string>();
  const processed = new Set<string>();
  const scanFolder = async ({ folder, kind, localDrop, since: sourceSince, notificationTitle, webTitle }: Source) => {
    try {
      const entries = await readdir(folder, { withFileTypes: true });
      unavailable.delete(folder);
      for (const entry of entries) {
        const accepted = kind === "legacy" ? visitorImageName
          : kind === "parking" ? /_FULL\.(png|jpe?g)$/i
          : kind === "lpr" ? /^[^_]+_.+\.(png|jpe?g)$/i
          : kind === "ztech" ? /^[^_]+_.+\.jpe?g$/i
          : /\.(png|jpe?g)$/i;
        if (!entry.isFile() || !accepted.test(entry.name)) continue;
        const file = path.join(folder, entry.name);
        const key = file.toLowerCase();
        if (processed.has(key)) continue;
        try {
        const info = await stat(file);
        const cutoff = kind === "parking" ? sourceSince ?? process.env.VIP_LPR_IMAGE_ALLOWED_SINCE
          : localDrop ? undefined
          : kind === "face-image" ? process.env.VIP_FACE_IMAGE_SINCE
          : kind === "lpr-image" ? process.env.VIP_LPR_IMAGE_SINCE
          : kind === "ztech" ? process.env.ZTECH_VIP_SINCE : undefined;
        if (cutoff) {
          const since = Date.parse(cutoff);
          // A copy into the local parking folder can retain the source modification date.
          const receivedAt = kind === "parking" && localDrop
            ? Math.max(info.birthtimeMs, info.mtimeMs)
            : info.mtimeMs;
          if (!Number.isFinite(since) || receivedAt < since) continue;
        }
        if (!info.size || Date.now() - info.mtimeMs < 2000) continue;
        if (kind === "lpr" && process.env.VIP_LPR_SINCE) {
          const since = Date.parse(process.env.VIP_LPR_SINCE);
          if (!Number.isFinite(since) || Math.max(info.birthtimeMs, info.mtimeMs) < since) continue;
        }
        let capturedAt = localDrop && Date.now() - info.mtimeMs > 86_400_000 ? new Date() : info.mtime;
        const timestamp = /(?:^|_)(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(?:_(\d{3}))?(?=_|\.)/i.exec(entry.name);
        if (timestamp) {
          const [, year, month, day, hour, minute, second, ms = "000"] = timestamp;
          const local = [year, month, day].join("-") + "T" + [hour, minute, second].join(":") + "." + ms;
          if (Number.isFinite(Date.parse(local))) capturedAt = appDayjs(local).toDate();
        }
        const ztechName = kind === "ztech" || kind === "face-image" ? entry.name.split("_")[0].trim() : null;
        if (kind === "ztech" && !ztechName) continue;
        let identityKey: ReturnType<typeof recognitionKey> = null;
        if (kind === "lpr" || kind === "lpr-image") {
          identityKey = recognitionKey("alpr", { plateNumber: entry.name.split("_")[0] });
          if (kind === "lpr" && !identityKey) continue;
        }
        if (kind === "face" || kind === "alpr") {
          const metadata = path.join(folder, path.parse(entry.name).name + ".json");
          const details = await lstat(metadata);
          if (!details.isFile() || details.size > 65536 || Date.now() - details.mtimeMs < 2000) continue;
          const event: unknown = JSON.parse((await readFile(metadata, "utf8")).replace(/^\uFEFF/, ""));
          const time = (event as { capturedAt?: unknown } | null)?.capturedAt;
          if (typeof time === "string" && /^\d{4}-\d{2}-\d{2}T/.test(time) && Number.isFinite(Date.parse(time))) {
            capturedAt = appDayjs(time).toDate();
          }
          identityKey = recognitionKey(kind, event);
          if (!identityKey) continue;
        }
        const parking = kind === "parking";
        const stored = parking ? await db.parkingArrival.findFirst({
          where: { path: key, imageBase64: { not: null } }, select: { id: true },
        }) : await db.visitorImageImport.findFirst({
          where: { path: key, imageBase64: { not: null } }, select: { requestId: true },
        });
        if (stored) {
          processed.add(key);
          continue;
        }
        const bytes = await readFile(file);
        if (bytes.length !== info.size || !isImage(file, bytes)) continue;
        const imageBase64 = bytes.toString("base64");
        const imported = await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text`;
          if (parking) {
            const arrival = await tx.parkingArrival.findUnique({ where: { path: key }, select: { id: true, imageBase64: true } });
            if (arrival) {
              if (!arrival.imageBase64) await tx.parkingArrival.update({ where: { id: arrival.id }, data: { imageBase64 } });
              return true;
            }
          }
          const existing = parking ? [] : await tx.$queryRaw<{ requestId: string }[]>`SELECT "requestId" FROM "VisitorImageImport" WHERE "path" = ${key}`;
          if (existing.length) {
            await tx.visitorImageImport.updateMany({
              where: { path: key, imageBase64: null }, data: { imageBase64 },
            });
            return true;
          }
          const namedIdentities = ztechName ? await tx.vipIdentity.findMany({
            where: { active: true, type: "FACE", displayName: { equals: ztechName, mode: "insensitive" } },
            select: { id: true, active: true, displayName: true }, take: 2,
          }) : [];
          if (kind === "ztech" && namedIdentities.length !== 1) return false;
          const identity = namedIdentities.length === 1 ? namedIdentities[0] : identityKey ? await tx.vipIdentity.findUnique({
            where: { type_identifier: identityKey }, select: { id: true, active: true, displayName: true },
          }) : null;
          if (kind !== "lpr-image" && identityKey && !identity?.active) return false;
          const host = kind === "legacy" ? "" : kind === "alpr" || kind === "lpr" || kind === "lpr-image" || kind === "parking" ? "LPR" : "Face";
          const plate = parking ? parkingPlate(entry.name) : "";
          const description = parking ? "Parking: " + (plate || "Unknown plate") : "vip visitor";
          const staff = await tx.staff.findMany({
            where: { status: "Active", ...employeeRoleWhere({ in: parking ? ["Parking"] : vipStaffTypes, mode: "insensitive" }) },
            select: { id: true, userId: true }, orderBy: { id: "asc" },
          });
          const visit = parking ? await tx.parkingArrival.create({ data: {
            code: await nextCode(tx, "PKG"), plateNumber: plate, path: key, fileName: entry.name, imageBase64, arrivedAt: capturedAt,
          }, select: { id: true, code: true } }) : await createVipVisit(tx, {
            vipIdentityId: identity?.active ? identity.id : null, description, registeredAt: capturedAt, host: host || null,
          });
          const { code } = visit;
          const source = parking ? { parkingId: visit.id } : { vipId: visit.id };
          const task = await tx.workOrder.create({ data: {
            code: await nextCode(tx, "WO"), ...source, task: parking ? description : "VIP visitor", category: parking ? "Parking" : "VIP-Visitor",
            location: parking ? "Parking" : "Condo", date: capturedAt, priority: "High", status: "Pending", staffId: staff[0]?.id,
            assignees: { create: staff.map(({ id }) => ({ staffId: id })) },
          } });
          const visitorName = parking ? plate : visitorNameFromImage(entry.name, identity?.active ? identity.displayName : null);
          const title = notificationTitle ?? (parking ? "Parking · Pending" : "New VIP Visitor");
          const message = parking ? (plate || "Unknown plate") + " · " + formatAppTime(capturedAt, "YYYY-MM-DD HH:mm:ss") + " MMT"
            : [code + ": " + (visitorName || "VIP visitor"), host, task.location,
            formatAppTime(capturedAt, "YYYY-MM-DD HH:mm:ss") + " MMT"].filter(Boolean).join(" · ");
          const pushData = {
            ...(parking ? { plateNumber: plate, parkingStatus: "Pending" } : {}),
            type: "VIP_REQUEST_ASSIGNED", taskId: task.id, taskCode: task.code,
            requestId: visit.id, requestCode: code, visitorName: visitorName ?? "",
            location: task.location, host, capturedAt: capturedAt.toISOString(), status: task.status,
          };
          const now = new Date();
          const admins = await tx.user.findMany({
            where: {
              status: "Active",
              role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } },
            },
            select: { id: true, role: { select: { permissions: true } } },
          });
          for (const admin of admins) {
            if (parking && (!rolePermissions(admin.role?.permissions).includes("maintenance") ||
                staff.some(person => person.userId === admin.id))) continue;
            await tx.notification.create({
              data: {
                code: await nextCode(tx, "NOT"),
                userId: admin.id,
                ...source,
                title: webTitle ?? title,
                message,
                type: "VIP_REQUEST_ASSIGNED",
                createdAt: now,
              },
            });
          }
          for (const person of staff) {
            await tx.notification.create({
              data: {
                code: await nextCode(tx, "NOT"),
                staffId: person.id,
                userId: parking ? person.userId : null,
                ...source,
                title,
                message,
                type: "VIP_REQUEST_ASSIGNED",
                createdAt: now,
              },
            });
            await tx.pushDelivery.create({ data: { staffId: person.id, title, body: message, data: pushData } });
          }
          if (!parking) await tx.visitorImageImport.create({
            data: { path: key, requestId: visit.id, fileName: entry.name, imageBase64 },
            select: { requestId: true },
          });
          console.info(`[visitor image] Created ${code} for ${entry.name}`);
          return true;
        });
        if (imported) processed.add(key);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT" && !(error instanceof SyntaxError)) {
            failures++;
            console.error(`[visitor image] Could not import ${entry.name}:`, error);
          }
        }
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      // Local drop folders can be created later. Keep polling them in the meantime.
      if (localDrop && code === "ENOENT") return;
      failures++;
      if (!unavailable.has(folder)) console.error("[visitor image] Scan failed:", kind, folder, code ?? error);
      unavailable.add(folder);
    }
  };
  const scan = async () => {
    if (running) return;
    running = true;
    failures = 0;
    try {
      await Promise.all(sources.map(scanFolder));
      return { failures };
    } finally { running = false; }
  };
  return scan;
}
