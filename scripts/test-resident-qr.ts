import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { syncResidentDoor, processResidentDoors, residentQrResponse } from "../src/lib/server/hikcentral/resident-door";
import { imageKey } from "../src/lib/server/hikcentral/qr-storage";

// Run only on a migrated local database. Every test record is rolled back.
test("Resident QR registration, recovery, access isolation and revocation", async () => {
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(process.env.DATABASE_URL!).hostname));
  const origin = "https://" + randomUUID() + ".invalid";
  Object.assign(process.env, {
    INTEGRATION_HIKCENTRAL_ORIGIN: origin, INTEGRATION_HIKCENTRAL_APP_KEY: "test",
    INTEGRATION_HIKCENTRAL_APP_SECRET: "test", INTEGRATION_HIKCENTRAL_USER_ID: "test",
    INTEGRATION_HIKCENTRAL_PERSON_ENABLED: "true", INTEGRATION_HIKCENTRAL_RESIDENT_ORG_ID: "42",
    INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY: "ab".repeat(32),
  });
  const db = new PrismaClient();
  const rollback = new Error("rollback");
  try {
    await assert.rejects(db.$transaction(async tx => {
      const unit = await tx.unit.findFirstOrThrow({ select: { id: true } });
      const resident = await tx.resident.create({ data: { code: randomUUID(), name: "QR test", unitId: unit.id } });
      const where = { residentId: resident.id };
      const row = () => tx.residentDoorCredential.findUniqueOrThrow({ where });
      const image = Buffer.from("test image bytes");
      let creations = 0, removals = 0;
      const mock: Parameters<typeof processResidentDoors>[1] = {
        serverOrigin: origin,
        async assertStaticQr() {},
        async create(fields, department) {
          assert.equal(department, "42");
          assert.equal(fields.cardNo, (await row()).cardNo);
          creations++;
          throw new Error("Timeout after creation");
        },
        async findManagedPerson(identity) {
          const matched = await tx.residentDoorCredential.findUniqueOrThrow({ where: { personCode: identity.code } });
          assert.equal(identity.cardNo, matched.cardNo);
          return "123";
        },
        async getStaticQr(id) { assert.equal(id, "123"); return { image, contentType: "image/png" }; },
        async remove(id) { assert.equal(id, "123"); removals++; },
      };
      await syncResidentDoor(tx, resident);
      await syncResidentDoor(tx, resident);
      assert.equal((await row()).status, "Pending");
      await assert.rejects(residentQrResponse(tx, resident.id), { status: 409 });
      await processResidentDoors(tx, mock, imageKey());
      assert.equal((await row()).status, "Creating");
      await tx.residentDoorCredential.update({ where, data: { nextAttemptAt: new Date(0) } });
      await processResidentDoors(tx, mock, imageKey());
      assert.equal(creations, 1);
      assert.equal((await row()).status, "Ready");
      assert.notEqual((await row()).encryptedImage, image.toString("base64"));
      await assert.rejects(residentQrResponse(tx, "other"), { status: 404 });
      const response = await residentQrResponse(tx, resident.id);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), image);
      assert.match(response.headers.get("cache-control")!, /no-store/);
      await tx.resident.update({ where: { id: resident.id }, data: { status: "Moved Out" } });
      await assert.rejects(residentQrResponse(tx, resident.id), { status: 404 });
      await processResidentDoors(tx, mock, imageKey());
      assert.equal(removals, 1);
      assert.equal(await tx.residentDoorCredential.count({ where }), 0);
      const active = await tx.resident.update({ where: { id: resident.id }, data: { status: "Active" } });
      await syncResidentDoor(tx, active, false);
      assert.equal(await tx.residentDoorCredential.count({ where }), 0);
      await syncResidentDoor(tx, active);
      await processResidentDoors(tx, { ...mock, async create(fields, department) {
        assert.equal(department, "42");
        return { id: "123", code: fields.personCode, name: "QR test", hasCard: true, hasFace: false };
      } }, imageKey());
      assert.equal((await row()).status, "Ready");
      await tx.resident.delete({ where: { id: resident.id } });
      await processResidentDoors(tx, mock, imageKey());
      assert.equal(removals, 2);
      throw rollback;
    }, { timeout: 15000 }), e => e === rollback);
  } finally { await db.$disconnect(); }
});
