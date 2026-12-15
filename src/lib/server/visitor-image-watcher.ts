import { readdir, stat, open } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";

const folder = process.env.VISITOR_IMAGE_FOLDER?.trim();
const visitorImageName = /^VIP\d{16}\.png$/i;
const globalWatcher = globalThis as typeof globalThis & { visitorImageWatcher?: boolean };

async function isImage(file: string) {
  const handle = await open(file, "r");
  try {
    const bytes = Buffer.alloc(12);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    return bytesRead >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  } finally { await handle.close(); }
}

export function startVisitorImageWatcher() {
  if (!folder || folder.toLowerCase() === "null") return;
  if (globalWatcher.visitorImageWatcher) return;
  globalWatcher.visitorImageWatcher = true;
  let running = false;
  const processed = new Set<string>();
  const scan = async () => {
    if (running) return;
    running = true;
    try {
      const entries = await readdir(folder, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !visitorImageName.test(entry.name)) continue;
        const file = path.join(folder, entry.name);
        const key = file.toLowerCase();
        if (processed.has(key)) continue;
        try {
        const info = await stat(file);
        if (!info.size || Date.now() - info.mtimeMs < 2000 || !(await isImage(file))) continue;
        await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text`;
          const existing = await tx.$queryRaw<{ requestId: string }[]>`SELECT "requestId" FROM "VisitorImageImport" WHERE "path" = ${key}`;
          if (existing.length) return;
          const code = await nextCode(tx, "REQ");
          const staff = await tx.staff.findMany({ where: { status: "Active", staffType: { is: { status: "Active", OR: [{ name: { equals: "Security", mode: "insensitive" } }, { name: { equals: "Manager", mode: "insensitive" } }] } } }, select: { id: true }, orderBy: { id: "asc" } });
          const request = await tx.maintenanceRequest.create({ data: { code, unitId: null, category: "VIP-Visitor", categories: ["vip-visitor"], priority: "High", description: "vip visitor", status: "Pending", approvedAt: new Date(), cost: null, date: new Date() } });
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
        });
        processed.add(key);
        } catch (error) { console.error(`[visitor image] Could not import ${entry.name}:`, error); }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("[visitor image] Scan failed:", error);
    } finally { running = false; }
  };
  void scan();
  setInterval(() => void scan(), 2000).unref();
}
