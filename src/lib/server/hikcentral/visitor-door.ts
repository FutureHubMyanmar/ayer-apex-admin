import { imageKey, encryptImage, decryptImage } from "./qr-storage";
import { createHash, randomBytes, randomInt } from "node:crypto";
import type { Prisma, PrismaClient, VisitorPass } from "@prisma/client";
import { z } from "zod";
import { HttpError } from "@/lib/server/session";
import { isGatePassActive } from "@/lib/visitor-door-qr";
import { HikCentralApiError, hikCentralEnvironment } from "./openapi";
import { createHikPersonClient, hikPersonId, visitorPersonPhone, visitorResidentLocation } from "./person";
import { hikQrResponse } from "./qr-image";
import { createHikCentralVisitorClient } from "./visitor";
import { createHikVehicleClient, processVisitorVehicles } from "./visitor-vehicles";

const outstanding = ["Pending", "Creating", "Reserved", "Ready", "Review"];
const personOutstanding = [...outstanding, "Updating"];
const imageCleared = { encryptedImage: null, imageContentType: null };
const leaseMs = 60_000;
const retryable = ["Pending", "Creating", "Reserved"];

type LegacyClient = ReturnType<typeof createHikCentralVisitorClient>;
type PersonClient = Pick<ReturnType<typeof createHikPersonClient>,
  "serverOrigin" | "assertStaticQr" | "create" | "findByCode" | "findManagedPerson" | "getStaticQr" | "remove" | "updateVisitorPerson">;
type PassForDoor = Pick<VisitorPass, "hostUnitId" | "validFrom" | "validTo" | "status">;

function doorSettings() {
  const accessLevelId = z.coerce.number().int().positive().max(2_147_483_647)
    .parse(process.env.INTEGRATION_HIKCENTRAL_ACCESS_LEVEL_ID);
  const accessLevelName = z.string().trim().min(1).max(128).parse(process.env.INTEGRATION_HIKCENTRAL_ACCESS_LEVEL_NAME);
  const visitorGroup = z.string().trim().min(1).max(64).parse(process.env.INTEGRATION_HIKCENTRAL_VISITOR_GROUP);
  const client = createHikCentralVisitorClient(hikCentralEnvironment());
  return { accessLevelId, accessLevelName, visitorGroup, client, key: imageKey() };
}

export function visitorDoorCreate(pass: PassForDoor): Prisma.VisitorDoorCredentialCreateNestedOneWithoutPassInput | undefined {
  const now = new Date();
  if (!pass.hostUnitId || pass.status !== "Active" || pass.validTo <= now || pass.validTo <= pass.validFrom) return;
  const pilotUnit = process.env.INTEGRATION_HIKCENTRAL_PILOT_UNIT_ID?.trim();
  if (pilotUnit && pilotUnit !== pass.hostUnitId) return;
  try {
    if (process.env.INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED === "true") {
      const personOrgIndexCode = hikPersonId.parse(process.env.INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ORG_ID);
      const { serverOrigin } = createHikPersonClient(hikCentralEnvironment());
      imageKey();
      return { create: {
        serverOrigin, validTo: pass.validTo, personOrgIndexCode, nextAttemptAt: now, vehicleNextAttemptAt: now,
        personCode: "SHV" + randomBytes(7).toString("hex").slice(0, 13).toUpperCase(),
        personCardNo: String(randomInt(10_000_000, 100_000_000)),
      } };
    }
    if (process.env.INTEGRATION_HIKCENTRAL_VISITOR_ENABLED !== "true") return;
    const { accessLevelId, accessLevelName, visitorGroup, client } = doorSettings();
    return { create: { accessLevelId, accessLevelName, visitorGroup, serverOrigin: client.serverOrigin, validTo: pass.validTo, nextAttemptAt: now } };
  } catch {
    throw new HttpError(503, "HikCentral gate QR setup is incomplete");
  }
}

export async function guardVisitorDoorChange(tx: Prisma.TransactionClient, id: string, changes: Partial<VisitorPass>) {
  await tx.$queryRaw`SELECT id FROM "VisitorPass" WHERE id = ${id} FOR UPDATE`;
  const current = await tx.visitorPass.findUnique({
    where: { id }, include: { doorCredential: { select: { id: true, status: true, validTo: true, nextAttemptAt: true, personOrgIndexCode: true } } },
  });
  if (!current) return;
  const changed = (field: keyof VisitorPass) => {
    const value = changes[field];
    return value !== undefined && (value instanceof Date ? +value !== +current[field]! : value !== current[field]);
  };
  const start = changes.validFrom ?? current.validFrom;
  const end = changes.validTo ?? current.validTo;
  const validityChanged = changed("validFrom") || changed("validTo");
  if (validityChanged && start >= end) throw new HttpError(400, "End date and time must be after the start");
  const door = current.doorCredential;
  if (!door) return;

  const hostChanged = changed("hostUnitId");
  const personChanged = validityChanged || hostChanged || changed("visitorName");
  const reactivating = changes.status === "Active" && current.status !== "Active";
  if (changed("type") || reactivating || (!door.personOrgIndexCode && personChanged)) {
    throw new HttpError(409, "Revoke this gate pass and create a new pass to change its gate access");
  }
  if (!door.personOrgIndexCode) return;

  const updatePerson = personChanged || changed("phone");
  const updateVehicle = validityChanged || changed("vehicleNo");
  if (!updatePerson) {
    if (updateVehicle) await tx.visitorDoorCredential.update({ where: { id: door.id }, data: { vehicleSyncPending: true } });
    return;
  }
  const now = new Date();
  const pending = door.status === "Pending" && door.nextAttemptAt <= now;
  if (current.status !== "Active" || door.validTo <= now || (!pending && !["Ready", "Updating"].includes(door.status))) {
    throw new HttpError(409, "Wait for an active HikCentral pass to finish issuing its Person QR before editing these fields");
  }
  if (validityChanged && end <= now) throw new HttpError(400, "The gate pass must end in the future");
  if (hostChanged) {
    const hostUnitId = changes.hostUnitId;
    const pilot = process.env.INTEGRATION_HIKCENTRAL_PILOT_UNIT_ID?.trim();
    const host = hostUnitId && (!pilot || hostUnitId === pilot) ? await tx.unit.findUnique({
      where: { id: hostUnitId }, select: { unitNumber: true, floor: { select: { level: true } } },
    }) : null;
    const location = visitorResidentLocation(host);
    if (!location.residentFloorNo || !location.residentRoomNo) {
      throw new HttpError(400, "Choose a HikCentral host unit with a valid floor and room number");
    }
  }

  const queued = await tx.visitorDoorCredential.updateMany({
    where: { id: door.id, status: door.status, ...(pending ? { nextAttemptAt: door.nextAttemptAt } : {}) },
    data: {
      validTo: end,
      // A pending job can still provision the Person using the new pass values.
      ...(pending ? { nextAttemptAt: new Date(+now + 1) } : { status: "Updating" }),
      ...(updateVehicle ? { vehicleSyncPending: true } : {}),
    },
  });
  if (!queued.count) throw new HttpError(409, "The HikCentral pass changed while saving. Try again.");
}

export async function visitorDoorQrResponse(db: PrismaClient, passId: string, hostUnitId?: string, ifNoneMatch?: string | null) {
  const now = new Date();
  const credential = await db.visitorDoorCredential.findFirst({
    where: {
      passId, status: "Ready", validTo: { gt: now },
      pass: {
        hostUnitId: hostUnitId ?? { not: null }, validTo: { gt: now },
        OR: [{ status: "Active" }, { status: "Checked In", type: "Multiple Entry" }],
      },
    },
    select: { id: true, encryptedImage: true, imageContentType: true, validTo: true, pass: { select: { validTo: true } } },
  });
  if (!credential?.pass || !credential.encryptedImage ||
      (credential.imageContentType !== "image/png" && credential.imageContentType !== "image/jpeg")) {
    throw new HttpError(404, "Gate QR unavailable");
  }
  try {
    const encrypted = credential.encryptedImage;
    const contentType = credential.imageContentType;
    const imageResponse = () => hikQrResponse(decryptImage(credential.id, encrypted), contentType);
    if (ifNoneMatch === undefined) return imageResponse();

    const validUntil = new Date(Math.min(credential.validTo.getTime(), credential.pass.validTo.getTime())).toISOString();
    const etag = '"' + createHash("sha256")
      .update(credential.encryptedImage).update(credential.imageContentType).update(validUntil)
      .digest("hex") + '"';
    const headers = {
      "Cache-Control": "private, no-cache",
      "ETag": etag,
      "Vary": "Authorization",
      "X-Visitor-QR-Valid-Until": validUntil,
    };
    if (ifNoneMatch === etag) return new Response(null, { status: 304, headers });

    const response = imageResponse();
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    return response;
  } catch {
    throw new HttpError(503, "Gate QR could not be loaded");
  }
}

const inactivePass: Prisma.VisitorDoorCredentialWhereInput[] = [
  { pass: null }, { pass: { hostUnitId: null } },
  { pass: { status: { notIn: ["Active", "Checked In"] } } },
  { pass: { status: "Checked In", type: { not: "Multiple Entry" } } },
];

export async function processVisitorDoors(db: PrismaClient, client: LegacyClient, key: Buffer) {
  const now = new Date();
  await db.visitorDoorCredential.updateMany({
    where: { personOrgIndexCode: null, validTo: { lte: now }, status: { in: outstanding } },
    data: { status: "Expired", ...imageCleared },
  });
  const candidates = await db.visitorDoorCredential.findMany({
    where: {
      personOrgIndexCode: null, serverOrigin: client.serverOrigin, validTo: { gt: now }, nextAttemptAt: { lte: now },
      OR: [
        { status: { in: retryable } },
        { status: { in: ["Ready", "Review"] }, appointmentId: { not: null }, OR: inactivePass },
      ],
    },
    orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }], take: 10, select: { id: true },
  });
  for (const { id } of candidates) await processCredential(db, client, key, id);
}

async function processCredential(db: PrismaClient, client: LegacyClient, key: Buffer, id: string) {
  const job = await db.visitorDoorCredential.findUnique({ where: { id }, include: { pass: true } });
  const now = new Date();
  if (!job || job.personOrgIndexCode || job.serverOrigin !== client.serverOrigin || !outstanding.includes(job.status) ||
      job.nextAttemptAt > now || job.validTo <= now) return;

  const { pass } = job;
  const active = !!pass?.hostUnitId && isGatePassActive(pass);
  if (active && ["Ready", "Review"].includes(job.status)) return;
  const lease = new Date(+now + leaseMs);
  const claimed = await db.visitorDoorCredential.updateMany({
    where: { id, status: job.status, nextAttemptAt: job.nextAttemptAt },
    data: { nextAttemptAt: lease },
  });
  if (!claimed.count) return;
  const finish = (data: Prisma.VisitorDoorCredentialUpdateManyMutationInput) => db.visitorDoorCredential.updateMany({
    where: { id, nextAttemptAt: lease, status: { in: outstanding } }, data,
  });
  const logIssue = (reason: string, code?: string) =>
    console.error(JSON.stringify({ service: "hikcentral-visitor", credentialId: id, reason, code }));

  try {
    // A process can die after submitting an appointment. Keep its state for manual reconciliation.
    if (job.status === "Creating") {
      await finish({ status: "Review" });
      logIssue("reservation_outcome_unknown");
      return;
    }
    if (!active || !pass) {
      if (job.appointmentId) await client.revoke(job.appointmentId);
      await finish({ status: "Revoked", ...imageCleared });
      return;
    }
    if (job.status === "Pending") {
      if (job.accessLevelId === null || job.accessLevelName === null || job.visitorGroup === null) {
        await finish({ status: "Review" });
        return;
      }
      await client.assertStaticQr();
      await client.assertVisitorAccessLevel(job.accessLevelId, job.accessLevelName);
      const validFrom = new Date(Math.max(+pass.validFrom, Math.ceil(Date.now() / 1000) * 1000));
      const validTo = new Date(Math.floor(+job.validTo / 1000) * 1000);
      if (validFrom >= validTo) {
        await finish({ status: "Expired", ...imageCleared });
        return;
      }
      if (!(await finish({ status: "Creating" })).count) return;
      const reservation = await client.reserve({ ...pass, validFrom, validTo },
        { id: job.accessLevelId, name: job.accessLevelName }, job.visitorGroup, pass.type === "Multiple Entry" ? 0 : 1);
      const saved = await finish({ status: "Reserved", appointmentId: reservation.appointRecordId, visitorId: reservation.visitorId, nextAttemptAt: now });
      // Recheck validity and acquire a fresh lease for the QR step.
      if (saved.count) await processCredential(db, client, key, id);
      return;
    }
    if (job.status === "Reserved" && job.visitorId) {
      const qr = await client.getQr(job.visitorId);
      if (qr.validDurationMinutes) {
        await finish({ status: "Review" });
        logIssue("dynamic_qr_cannot_be_stored");
        return;
      }
      await finish({ status: "Ready", encryptedImage: encryptImage(key, id, qr.image), imageContentType: qr.contentType, nextAttemptAt: now });
    }
  } catch (error) {
    logIssue("request_failed", error instanceof HikCentralApiError ? error.code : undefined);
  }
}

export async function processVisitorPersonDoors(db: PrismaClient, client: PersonClient, key: Buffer) {
  const now = new Date();
  const candidates = await db.visitorDoorCredential.findMany({
    where: {
      personOrgIndexCode: { not: null }, serverOrigin: client.serverOrigin, nextAttemptAt: { lte: now },
      OR: [
        { status: { in: [...retryable, "Updating"] } },
        { status: { in: ["Ready", "Review"] }, OR: [{ validTo: { lte: now } }, ...inactivePass] },
      ],
    },
    orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }], take: 10, select: { id: true },
  });
  for (const { id } of candidates) await processPersonCredential(db, client, key, id);
}

async function processPersonCredential(db: PrismaClient, client: PersonClient, key: Buffer, id: string) {
  const job = await db.visitorDoorCredential.findUnique({
    where: { id },
    include: { pass: { include: { hostUnit: { select: { unitNumber: true, floor: { select: { level: true } } } } } } },
  });
  const now = new Date();
  if (!job?.personOrgIndexCode || !job.personCode || !job.personCardNo || job.serverOrigin !== client.serverOrigin ||
      job.nextAttemptAt > now || !personOutstanding.includes(job.status)) return;

  const { pass, personCode, personCardNo, personOrgIndexCode, personId } = job;
  const active = !!pass?.hostUnitId && isGatePassActive(pass) && job.validTo > now;
  if (active && (job.status === "Ready" || job.status === "Review")) return;
  const lease = new Date(+now + leaseMs);
  const claimed = await db.visitorDoorCredential.updateMany({
    where: { id, status: job.status, nextAttemptAt: job.nextAttemptAt }, data: { nextAttemptAt: lease },
  });
  if (!claimed.count) return;

  const finish = (data: Prisma.VisitorDoorCredentialUpdateManyMutationInput) => db.visitorDoorCredential.updateMany({
    where: { id, nextAttemptAt: lease, status: { in: personOutstanding } }, data,
  });
  const identity = { code: personCode, cardNo: personCardNo, orgIndexCode: personOrgIndexCode, id: personId };
  const logIssue = (reason: string, error?: unknown) => console.error(JSON.stringify({
    service: "hikcentral-visitor-person", credentialId: id, reason,
    code: error instanceof HikCentralApiError ? error.code : undefined,
  }));

  try {
    if (!active || !pass) {
      const remoteId = job.status === "Pending" ? null : await client.findManagedPerson(identity);
      if (!remoteId && !personId && job.validTo > now && ["Creating", "Review"].includes(job.status)) {
        await finish({ status: "Review", ...imageCleared });
        return;
      }
      if (remoteId) await client.remove(remoteId);
      await finish({ status: job.validTo <= now ? "Expired" : "Revoked", ...imageCleared });
      return;
    }

    if (job.status === "Creating") {
      const remoteId = await client.findManagedPerson(identity);
      if (remoteId) await finish({ status: "Reserved", personId: remoteId, nextAttemptAt: now });
      else {
        await finish({ status: "Review" });
        logIssue("person_creation_outcome_unknown");
      }
      return;
    }

    const safeName = Array.from(pass.visitorName.replace(/[\x00-\x1f\x7f'/\\:*?"<>|]/g, " ").trim()).slice(0, 32).join("") || "Visitor";
    if (job.status === "Updating") {
      const remoteId = await client.findManagedPerson(identity);
      if (!remoteId) throw new Error("HikCentral Person for this pass was not found");
      await client.updateVisitorPerson(remoteId, {
        personGivenName: safeName, phoneNo: visitorPersonPhone(pass.phone) ?? "",
        ...visitorResidentLocation(pass.hostUnit), beginTime: pass.validFrom, endTime: job.validTo,
      });
      const result = await db.visitorDoorCredential.updateMany({
        where: {
          id, nextAttemptAt: lease, status: "Updating", validTo: job.validTo,
          pass: { id: pass.id, status: pass.status, validFrom: pass.validFrom, visitorName: pass.visitorName, phone: pass.phone, hostUnitId: pass.hostUnitId },
        },
        data: { status: "Ready", nextAttemptAt: now },
      });
      if (!result.count) await finish({ nextAttemptAt: now });
      return;
    }

    if (job.status === "Pending") {
      await client.assertStaticQr();
      const begin = Math.max(+pass.validFrom, Math.ceil(Date.now() / 1000) * 1000);
      const end = Math.floor(+job.validTo / 1000) * 1000;
      if (begin >= end) {
        await finish({ status: "Expired" });
        return;
      }
      if (!(await finish({ status: "Creating" })).count) return;
      const person = await client.create({
        personCode, personGivenName: safeName, personFamilyName: pass.code,
        ...visitorResidentLocation(pass.hostUnit),
        phoneNo: visitorPersonPhone(pass.phone),
        cardNo: personCardNo, beginTime: new Date(begin).toISOString(), endTime: new Date(end).toISOString(),
      }, personOrgIndexCode);
      const saved = await finish({ status: "Reserved", personId: person.id, nextAttemptAt: now });
      // Recheck validity and acquire a fresh lease for the QR step.
      if (saved.count) await processPersonCredential(db, client, key, id);
      return;
    }

    if (job.status === "Reserved" && personId) {
      const qr = await client.getStaticQr(personId, personCardNo);
      await finish({ status: "Ready", encryptedImage: encryptImage(key, id, qr.image), imageContentType: qr.contentType, nextAttemptAt: now });
    }
  } catch (error) {
    logIssue("request_failed", error);
  }
}

const background = globalThis as typeof globalThis & {
  skyHavenVisitorDoorWorker?: NodeJS.Timeout;
  prepareVisitorDoor?: (passId: string) => Promise<boolean>;
};

// Run after commit. The normal worker and this path share the same atomic job claim.
export async function prepareVisitorDoor(db: PrismaClient, passId: string, key: Buffer,
  persons?: PersonClient, legacy?: LegacyClient) {
  const job = await db.visitorDoorCredential.findUnique({
    where: { passId }, select: { id: true, personOrgIndexCode: true, status: true },
  });
  if (!job) return false;
  if (job.status === "Ready") return true;
  if (job.personOrgIndexCode && persons) await processPersonCredential(db, persons, key, job.id);
  else if (!job.personOrgIndexCode && legacy) await processCredential(db, legacy, key, job.id);
  else return false;
  const result = await db.visitorDoorCredential.findUnique({
    where: { passId }, select: { status: true },
  });
  return result?.status === "Ready";
}

export async function wakeVisitorDoors(passId: string, waitMs = 0) {
  const work = background.prepareVisitorDoor?.(passId);
  if (!work || !waitMs) return false;
  // A slow controller must not hold up invite creation. Work continues on timeout.
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([work, new Promise<boolean>(resolve => {
      timer = setTimeout(() => resolve(false), waitMs);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

export function startVisitorDoorWorker(db: PrismaClient) {
  if (background.skyHavenVisitorDoorWorker) return;
  const personEnabled = process.env.INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED === "true";
  const legacyEnabled = process.env.INTEGRATION_HIKCENTRAL_VISITOR_ENABLED === "true";
  if (!personEnabled && !legacyEnabled) return;
  let key: Buffer;
  let persons: PersonClient | undefined;
  let legacy: LegacyClient | undefined;
  let vehicles: ReturnType<typeof createHikVehicleClient> | undefined;
  const vehicleGroup = hikPersonId.safeParse(process.env.INTEGRATION_HIKCENTRAL_VISITOR_VEHICLE_GROUP_ID);
  try {
    key = imageKey();
    if (personEnabled) persons = createHikPersonClient(hikCentralEnvironment());
    if (persons && vehicleGroup.success) vehicles = createHikVehicleClient(hikCentralEnvironment());
    if (legacyEnabled) legacy = createHikCentralVisitorClient(hikCentralEnvironment());
  } catch {
    console.error("[hikcentral-visitor] Gate QR setup is incomplete");
    return;
  }
  let running = false;
  let preparing = 0;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      if (persons) await processVisitorPersonDoors(db, persons, key);
      if (legacy) await processVisitorDoors(db, legacy, key);
      if (persons && vehicles && vehicleGroup.success) await processVisitorVehicles(db, vehicles, persons, vehicleGroup.data);
    } catch {
      console.error("[hikcentral-visitor] Queue processing failed");
    } finally {
      running = false;
    }
  };
  // Don't wait behind vehicle sync. Overflow remains in the durable queue.
  background.prepareVisitorDoor = async passId => {
    if (preparing >= 4) return false;
    preparing++;
    try {
      return await prepareVisitorDoor(db, passId, key, persons, legacy);
    } catch {
      console.error("[hikcentral-visitor] Immediate QR preparation failed");
      return false;
    } finally {
      preparing--;
    }
  };
  background.skyHavenVisitorDoorWorker = setInterval(() => void tick(), 5000).unref();
  void tick();
}
