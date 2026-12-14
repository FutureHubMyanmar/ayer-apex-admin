import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { isGatePassActive } from "@/lib/visitor-door-qr";
import { createHikCentralOpenApiClient, HikCentralApiError, type HikCentralConfig } from "./openapi";
import { hikPersonId, type createHikPersonClient } from "./person";

const path = "/artemis/api/resource/v1/vehicle";
const plateSchema = z.string().trim().regex(/^[^'\/\\:*?"<>|\x00-\x1f\x7f]{1,32}$/u);
const vehicle = z.object({
  vehicleId: hikPersonId,
  plateNo: z.string(),
  vehicleGroupIndexCode: hikPersonId,
  personName: z.string().nullish(),
  effectiveDate: z.string().nullish(),
  expiredDate: z.string().nullish(),
});
const searchPage = z.object({ total: z.number().int().nonnegative(), list: z.array(vehicle).default([]) });

function samePlate(first: string, second: string) {
  return first.toUpperCase() === second.toUpperCase();
}

function sameOwner(expected: string, actual?: string | null) {
  const compact = (name: string) => name.normalize("NFC").replace(/\s+/gu, "");
  return !!actual && compact(expected) === compact(actual);
}

const vehicleTime = (time: Date) => appDayjs(time).format("YYYY-MM-DDTHH:mm:ssZ");

export function createHikVehicleClient(config: HikCentralConfig, request?: typeof fetch) {
  const { serverOrigin, post } = createHikCentralOpenApiClient(config, request);
  return {
    serverOrigin,
    async add(personId: string, plateNo: string, groupId: string, from: Date, to: Date) {
      const added = vehicle.parse(await post(path + "/single/add", {
        plateNo, personId, vehicleGroupIndexCode: groupId, effectiveDate: vehicleTime(from), expiredDate: vehicleTime(to),
      }));
      if (!samePlate(added.plateNo, plateNo) || added.vehicleGroupIndexCode !== groupId) {
        throw new Error("HikCentral returned a different Vehicle after creation");
      }
      return added;
    },
    async updateValidity(vehicleId: string, personId: string, plateNo: string, groupId: string, from: Date, to: Date) {
      await post(path + "/single/update", {
        vehicleId, personId, plateNo, vehicleGroupIndexCode: groupId, effectiveDate: vehicleTime(from), expiredDate: vehicleTime(to),
      });
    },
    async findByPlate(plateNo: string, groupId: string) {
      const pageSize = 100;
      for (let pageNo = 1; ; pageNo++) {
        const page = searchPage.parse(await post(path + "/advance/vehicleList", {
          plateNo, vehicleGroupIndexCode: groupId, pageNo, pageSize,
        }));
        const match = page.list.find(row => row.vehicleGroupIndexCode === groupId && samePlate(row.plateNo, plateNo));
        if (match) return match;
        if (pageNo * pageSize >= page.total || page.list.length === 0) return null;
      }
    },
    async findById(vehicleId: string) {
      try {
        const found = vehicle.parse(await post(path + "/indexCode/vehicleInfo", { vehicleIndexCode: vehicleId }));
        if (found.vehicleId !== vehicleId) throw new Error("HikCentral returned a different Vehicle ID");
        return found;
      } catch (error) {
        if (error instanceof HikCentralApiError && error.code === "128") return null;
        throw error;
      }
    },
    async remove(vehicleId: string) {
      try {
        await post(path + "/single/delete", { vehicleId });
      } catch (error) {
        if (!(error instanceof HikCentralApiError && error.code === "128")) throw error;
      }
    },
  };
}

const emptyVehicle = { personVehicleId: null, personVehiclePlate: null, personVehicleGroupId: null };
const issuedStatuses = ["Reserved", "Ready"];
const retainedStatuses = [...issuedStatuses, "Updating"];
type VehicleClient = ReturnType<typeof createHikVehicleClient>;
type PersonLookup = Pick<ReturnType<typeof createHikPersonClient>, "findByCode">;

export async function processVisitorVehicles(db: PrismaClient, client: VehicleClient, persons: PersonLookup, groupId: string) {
  const now = new Date();
  const candidates = await db.visitorDoorCredential.findMany({
    where: {
      serverOrigin: client.serverOrigin, personId: { not: null }, vehicleNextAttemptAt: { lte: now },
      OR: [
        {
          status: { in: issuedStatuses }, vehicleSyncPending: true, validTo: { gt: now },
          OR: [{ pass: { vehicleNo: { not: null } } }, { personVehiclePlate: { not: null } }],
        },
        {
          personVehiclePlate: { not: null },
          OR: [
            { validTo: { lte: now } }, { status: { notIn: retainedStatuses } },
            { pass: null }, { pass: { hostUnitId: null } },
            { pass: { status: { notIn: ["Active", "Checked In"] } } },
            { pass: { status: "Checked In", type: { not: "Multiple Entry" } } },
          ],
        },
      ],
    },
    select: { id: true }, orderBy: [{ vehicleNextAttemptAt: "asc" }, { id: "asc" }], take: 10,
  });
  for (const { id } of candidates) await processVehicle(db, client, persons, groupId, id);
}

async function processVehicle(db: PrismaClient, client: VehicleClient, persons: PersonLookup, groupId: string, id: string) {
  const job = await db.visitorDoorCredential.findUnique({ where: { id }, include: { pass: true } });
  const now = new Date();
  if (!job?.personId || !job.personCode || job.serverOrigin !== client.serverOrigin || job.vehicleNextAttemptAt > now) return;
  const { pass, personId, personCode, personVehicleId, personVehiclePlate, personVehicleGroupId } = job;
  const active = !!pass?.hostUnitId && isGatePassActive(pass) && retainedStatuses.includes(job.status) && job.validTo > now;
  if (active && (!job.vehicleSyncPending || job.status === "Updating")) return;
  const target = active ? plateSchema.safeParse(pass?.vehicleNo) : null;
  const plateNo = target?.success ? target.data : null;

  const lease = new Date(+now + 60_000);
  const claim = await db.visitorDoorCredential.updateMany({
    where: { id, vehicleNextAttemptAt: job.vehicleNextAttemptAt }, data: { vehicleNextAttemptAt: lease },
  });
  if (!claim.count) return;
  const leased = { id, vehicleNextAttemptAt: lease };
  const save = (data: Prisma.VisitorDoorCredentialUpdateManyMutationInput) =>
    db.visitorDoorCredential.updateMany({ where: leased, data });
  const expectedPass = { id: pass?.id, vehicleNo: pass?.vehicleNo, validFrom: pass?.validFrom, validTo: pass?.validTo };
  async function finish() {
    if (pass) await db.visitorDoorCredential.updateMany({
      where: { ...leased, pass: expectedPass }, data: { vehicleSyncPending: false },
    });
    await save({ vehicleNextAttemptAt: now });
  }
  const issue = (reason: string, error?: unknown) => console.error(JSON.stringify({
    service: "hikcentral-visitor-vehicle", credentialId: id, reason,
    code: error instanceof HikCentralApiError ? error.code : undefined,
  }));

  try {
    if (personVehiclePlate && personVehicleGroupId) {
      const existing = personVehicleId
        ? await client.findById(personVehicleId)
        : await client.findByPlate(personVehiclePlate, personVehicleGroupId);
      if (existing) {
        if (existing.vehicleGroupIndexCode !== personVehicleGroupId || !samePlate(existing.plateNo, personVehiclePlate)) {
          throw new Error("The tracked HikCentral Vehicle no longer matches");
        }
        if (existing.personName || !personVehicleId) {
          const owner = await persons.findByCode(personCode);
          if (owner.id !== personId || !sameOwner(owner.name, existing.personName)) {
            throw new Error("The HikCentral Vehicle owner no longer matches");
          }
        }
        if (pass && plateNo && samePlate(plateNo, personVehiclePlate) && personVehicleGroupId === groupId) {
          const from = vehicleTime(pass.validFrom);
          const to = vehicleTime(job.validTo);
          if (Date.parse(existing.effectiveDate ?? "") !== Date.parse(from) || Date.parse(existing.expiredDate ?? "") !== Date.parse(to)) {
            await client.updateValidity(existing.vehicleId, personId, plateNo, groupId, pass.validFrom, job.validTo);
          }
          await save({ personVehicleId: existing.vehicleId });
          await finish();
          return;
        }
        await client.remove(existing.vehicleId);
      }
      await save(emptyVehicle);
    }

    if (!plateNo || !pass) {
      if (active && pass?.vehicleNo?.trim()) issue("invalid_plate");
      await finish();
      return;
    }

    const existing = await client.findByPlate(plateNo, groupId);
    if (existing) {
      const owner = await persons.findByCode(personCode);
      if (owner.id !== personId || !sameOwner(owner.name, existing.personName)) issue("plate_already_registered");
      await finish();
      return;
    }
    const from = new Date(Math.max(+pass.validFrom, Date.now()));
    if (Math.floor(+from / 1000) >= Math.floor(+job.validTo / 1000)) return;

    const staged = await db.visitorDoorCredential.updateMany({
      where: { ...leased, personId, status: { in: issuedStatuses }, pass: { ...expectedPass, status: pass.status } },
      data: { personVehiclePlate: plateNo, personVehicleGroupId: groupId, personVehicleId: null },
    });
    if (!staged.count) return;
    const added = await client.add(personId, plateNo, groupId, from, job.validTo);
    await save({ personVehicleId: added.vehicleId });
    await finish();
  } catch (error) {
    issue("request_failed", error);
  }
}
