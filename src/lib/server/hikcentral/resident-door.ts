import { randomBytes, randomInt } from "node:crypto";
import type { Prisma, PrismaClient, Resident } from "@prisma/client";
import { HttpError } from "@/lib/server/session";
import { hikCentralEnvironment, HikCentralApiError } from "./openapi";
import { createHikPersonClient, hikPersonId, visitorPersonPhone, visitorResidentLocation } from "./person";
import { decryptImage, encryptImage, imageKey } from "./qr-storage";
import { hikQrResponse } from "./qr-image";

type Client = Pick<ReturnType<typeof createHikPersonClient>,
  "serverOrigin" | "assertStaticQr" | "findManagedPerson" | "create" | "getStaticQr" | "remove">;
const day = 86400000;
const org = () => process.env.INTEGRATION_HIKCENTRAL_RESIDENT_ORG_ID?.trim();
export const residentQrEnabled = () => process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED === "true" && !!org();

export async function syncResidentDoor(tx: Prisma.TransactionClient, resident: Resident, allowIssue = true) {
  if (!residentQrEnabled()) return;
  const now = new Date();
  const old = await tx.residentDoorCredential.findUnique({ where: { residentId: resident.id } });
  if (!old && !allowIssue) return;
  const start = resident.moveInDate ?? resident.createdAt;
  const end = resident.moveOutDate ?? old?.validTo ?? new Date(Math.max(+now, +start) + 365 * day);
  const active = resident.status === "Active" && !!resident.unitId && +end > Math.max(+start, +now);
  if (old && active && +old.validFrom === +start && +old.validTo === +end) return;
  // Detach rather than delete so the worker can revoke a previously issued card.
  if (old) await tx.residentDoorCredential.update({
    where: { id: old.id }, data: { residentId: null, encryptedImage: null, imageContentType: null },
  });
  if (!active) return;
  const orgIndexCode = hikPersonId.parse(org());
  const { serverOrigin } = createHikPersonClient(hikCentralEnvironment());
  imageKey();
  await tx.residentDoorCredential.create({ data: {
    residentId: resident.id, orgIndexCode, serverOrigin, validFrom: start, validTo: end,
    personCode: "SHR" + randomBytes(7).toString("hex").slice(0, 13).toUpperCase(),
    cardNo: String(randomInt(100000000, 1000000000)), nextAttemptAt: now,
  } });
}

export async function processResidentDoors(db: Prisma.TransactionClient, client: Client, key: Buffer) {
  const now = new Date();
  const jobs = await db.residentDoorCredential.findMany({
    where: { serverOrigin: client.serverOrigin, nextAttemptAt: { lte: now }, OR: [
      { status: { in: ["Pending", "Creating", "Reserved"] } },
      { status: "Ready", OR: [{ residentId: null }, { validTo: { lte: now } },
        { resident: { status: { not: "Active" } } }, { resident: { unitId: null } }] },
    ] },
    orderBy: { nextAttemptAt: "asc" }, take: 8, select: { id: true },
  });
  for (const { id } of jobs) {
    const job = await db.residentDoorCredential.findUnique({
      where: { id }, include: { resident: { include: { unit: { select: {
        unitNumber: true, floor: { select: { level: true } },
      } } } } },
    });
    if (!job || job.nextAttemptAt > now || job.status === "Revoked") continue;
    const { resident: r, personCode, cardNo, orgIndexCode, personId } = job;
    const lease = new Date(Date.now() + 90000);
    const claimed = await db.residentDoorCredential.updateMany({
      where: { id, residentId: job.residentId, nextAttemptAt: job.nextAttemptAt, status: job.status },
      data: { nextAttemptAt: lease },
    });
    if (!claimed.count) continue;
    const finish = (data: Prisma.ResidentDoorCredentialUncheckedUpdateManyInput) =>
      db.residentDoorCredential.updateMany({ where: { id, nextAttemptAt: lease, residentId: job.residentId }, data });
    try {
      const identity = { code: personCode, cardNo, orgIndexCode, id: personId };
      if (!r?.unitId || r.status !== "Active" || +job.validTo <= Date.now()) {
        const remote = job.status === "Pending" ? null : await client.findManagedPerson(identity);
        if (remote) await client.remove(remote);
        await finish({ status: "Revoked", residentId: null, encryptedImage: null, imageContentType: null });
        continue;
      }
      if (job.status === "Ready" || orgIndexCode !== org()) continue;
      // Persist identity before the network call. Reconcile timeouts by code and card before retrying.
      let remote = job.status === "Pending" ? null : await client.findManagedPerson(identity);
      if (!remote) {
        if (personId) throw new Error("Previously assigned Person missing");
        await client.assertStaticQr();
        const begin = Math.max(+job.validFrom, Math.ceil(Date.now() / 1000) * 1000);
        if (begin >= +job.validTo) continue;
        if (!(await finish({ status: "Creating" })).count) continue;
        const name = r.name.replace(/[\x00-\x1f\x7f'/\\:*?"<>|]/g, " ").trim();
        remote = (await client.create({
          personCode, cardNo, personGivenName: Array.from(name).slice(0, 32).join("") || "Resident",
          personFamilyName: r.code, phoneNo: visitorPersonPhone(r.phone), ...visitorResidentLocation(r.unit),
          beginTime: new Date(begin).toISOString(), endTime: job.validTo.toISOString(),
        }, orgIndexCode)).id;
      }
      if (!(await finish({ status: "Reserved", personId: remote })).count) continue;
      const qr = await client.getStaticQr(remote, cardNo);
      await finish({ status: "Ready", encryptedImage: encryptImage(key, id, qr.image),
        imageContentType: qr.contentType, nextAttemptAt: new Date() });
    } catch (e) {
      console.error("[hikcentral-resident] Retry scheduled", id, e instanceof HikCentralApiError ? e.code : "");
    }
  }
}

export async function residentQrResponse(db: Prisma.TransactionClient, residentId: string) {
  if (!residentQrEnabled()) throw new HttpError(404, "Resident QR is not configured");
  const now = new Date();
  const row = await db.residentDoorCredential.findFirst({ where: {
    residentId, resident: { status: "Active", unitId: { not: null } }, validTo: { gt: now },
    orgIndexCode: org(), serverOrigin: createHikPersonClient(hikCentralEnvironment()).serverOrigin,
  } });
  if (!row) throw new HttpError(404, "No active resident QR");
  if (row.validFrom > now) throw new HttpError(403, "QR becomes available on move-in");
  if (row.status !== "Ready") throw new HttpError(409, "Preparing resident QR");
  if (!row.encryptedImage || (row.imageContentType !== "image/png" && row.imageContentType !== "image/jpeg"))
    throw new HttpError(503, "Resident QR unavailable");
  return hikQrResponse(decryptImage(row.id, row.encryptedImage), row.imageContentType);
}

const runtime = globalThis as typeof globalThis & { residentQrTimer?: NodeJS.Timeout };
export function startResidentDoorWorker(db: PrismaClient) {
  if (runtime.residentQrTimer || !residentQrEnabled()) return;
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      await processResidentDoors(db, createHikPersonClient(hikCentralEnvironment()), imageKey());
    } catch {
      console.error("[hikcentral-resident] Check QR settings and database migration");
    } finally {
      busy = false;
    }
  }
  runtime.residentQrTimer = setInterval(tick, 5000).unref();
  void tick();
}
