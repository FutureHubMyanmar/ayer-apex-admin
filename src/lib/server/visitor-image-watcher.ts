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
          const unit = await tx.unit.findUnique({ where: { unitNumber: "A-101" }, select: { id: true } });
          if (!unit) throw new Error("Default unit A-101 was not found; visitor request was not created.");
          const code = await nextCode(tx, "REQ");
          const request = await tx.maintenanceRequest.create({ data: { code, unitId: unit.id, category: "VIP-Visitor", categories: ["vip-visitor"], priority: "High", description: "vip visitor", status: "Pending", cost: null, date: new Date() } });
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
