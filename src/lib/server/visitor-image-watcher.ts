import { readdir, stat, open, readFile, lstat } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";

import { recognitionKey, type RecognitionSource } from "./vip-recognition";

type Source = { folder: string; kind: RecognitionSource | "legacy" | "ztech" };
function configuredSources(): Source[] {
  const sources: Source[] = [];
  function add(folder: string | undefined, kind: Source["kind"]) {
    const dir = folder?.trim();
    if (dir && dir.toLowerCase() !== "null") sources.push({ folder: path.resolve(dir), kind });
  }
  add(process.env.VIP_FACE_FOLDER, "face");
  add(process.env.VIP_ALPR_FOLDER, "alpr");
  const ztech = process.env.ZTECH_VIP_FOLDER?.trim();
  if (ztech && path.basename(path.resolve(ztech)).toUpperCase() === "VIP") add(ztech, "ztech");
  if (!sources.length) add(process.env.VISITOR_IMAGE_FOLDER, "legacy");
  return sources;
}
const visitorImageName = /^VIP\d{16}\.png$/i;
const globalWatcher = globalThis as typeof globalThis & { visitorImageWatcher?: boolean };

async function isImage(file: string) {
  const handle = await open(file, "r");
  try {
    const bytes = Buffer.alloc(12);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    if (/\.jpe?g$/i.test(file)) return bytesRead >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    return bytesRead >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  } finally { await handle.close(); }
}

export function startVisitorImageWatcher() {
  const sources = configuredSources();
  if (!sources.length) return;
  if (globalWatcher.visitorImageWatcher) return;
  globalWatcher.visitorImageWatcher = true;
  let running = false;
  const processed = new Set<string>();
  const scanFolder = async ({ folder, kind }: Source) => {
    try {
      const entries = await readdir(folder, { withFileTypes: true });
      for (const entry of entries) {
        const accepted = kind === "legacy" ? visitorImageName
          : kind === "ztech" ? /^[^_]+_.+\.jpe?g$/i
          : /\.(png|jpe?g)$/i;
        if (!entry.isFile() || !accepted.test(entry.name)) continue;
        const file = path.join(folder, entry.name);
        const key = file.toLowerCase();
        if (processed.has(key)) continue;
        try {
        const info = await stat(file);
        if (kind === "ztech" && process.env.ZTECH_VIP_SINCE) {
          const since = Date.parse(process.env.ZTECH_VIP_SINCE);
          if (!Number.isFinite(since) || info.mtimeMs < since) continue;
        }
        if (!info.size || Date.now() - info.mtimeMs < 2000 || !(await isImage(file))) continue;
        const ztechName = kind === "ztech" ? entry.name.split("_")[0].trim() : null;
        if (kind === "ztech" && !ztechName) continue;
        let identityKey: ReturnType<typeof recognitionKey> = null;
        if (kind === "face" || kind === "alpr") {
          const metadata = path.join(folder, path.parse(entry.name).name + ".json");
          const details = await lstat(metadata);
          if (!details.isFile() || details.size > 65536 || Date.now() - details.mtimeMs < 2000) continue;
          const event: unknown = JSON.parse((await readFile(metadata, "utf8")).replace(/^\uFEFF/, ""));
          identityKey = recognitionKey(kind, event);
          if (!identityKey) continue;
        }
        const imported = await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text`;
          const existing = await tx.$queryRaw<{ requestId: string }[]>`SELECT "requestId" FROM "VisitorImageImport" WHERE "path" = ${key}`;
          if (existing.length) return true;
          const namedIdentities = ztechName ? await tx.vipIdentity.findMany({
            where: { active: true, displayName: { equals: ztechName, mode: "insensitive" } },
            select: { id: true, active: true }, take: 2,
          }) : [];
          if (ztechName && namedIdentities.length !== 1) return false;
          const identity = ztechName ? namedIdentities[0] : identityKey ? await tx.vipIdentity.findUnique({
            where: { type_identifier: identityKey }, select: { id: true, active: true },
          }) : null;
          if (identityKey && !identity?.active) return false;
          const code = await nextCode(tx, "REQ");
          const staff = await tx.staff.findMany({ where: { status: "Active", staffType: { is: { status: "Active", OR: [{ name: { equals: "Security", mode: "insensitive" } }, { name: { equals: "Manager", mode: "insensitive" } }] } } }, select: { id: true }, orderBy: { id: "asc" } });
          const request = await tx.maintenanceRequest.create({ data: { code, vipIdentityId: identity?.id, unitId: null, category: "VIP-Visitor", categories: ["vip-visitor"], priority: "High", description: "vip visitor", status: "Pending", approvedAt: new Date(), cost: null, date: new Date() } });
          const task = await tx.workOrder.create({ data: {
            code: await nextCode(tx, "WO"), requestId: request.id, task: "VIP visitor", category: "VIP-Visitor",
            location: "Condo", priority: "High", status: "Pending", staffId: staff[0]?.id,
            assignees: { create: staff.map(({ id }) => ({ staffId: id })) },
          } });
          for (const person of staff) {
            const title = "New VIP Request";
            const message = `${code}: VIP visitor at Condo`;
            await tx.notification.create({ data: { code: await nextCode(tx, "NOT"), staffId: person.id, requestId: request.id, title, message, type: "VIP_REQUEST_ASSIGNED" } });
            await tx.pushDelivery.create({ data: { staffId: person.id, title, body: message, data: { type: "VIP_REQUEST_ASSIGNED", taskId: task.id, taskCode: task.code, requestId: request.id, status: task.status } } });
          }
          await tx.$executeRaw`INSERT INTO "VisitorImageImport" ("path", "requestId", "fileName") VALUES (${key}, ${request.id}, ${entry.name})`;
          console.info(`[visitor image] Created ${code} for ${entry.name}`);
          return true;
        });
        if (imported) processed.add(key);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT" && !(error instanceof SyntaxError)) {
            console.error(`[visitor image] Could not import ${entry.name}:`, error);
          }
        }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("[visitor image] Scan failed:", error);
    }
  };
  const scan = async () => {
    if (running) return;
    running = true;
    try {
      for (const source of sources) await scanFolder(source);
    } finally { running = false; }
  };
  void scan();
  setInterval(() => void scan(), 2000).unref();
}
