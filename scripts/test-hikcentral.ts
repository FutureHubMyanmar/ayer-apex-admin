import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import test from "node:test";
import type { Prisma, PrismaClient } from "@prisma/client";
import { createHikPersonClient, runHikPersonAction, visitorPersonPhone, visitorResidentLocation } from "../src/lib/server/hikcentral/person";
import { createHikCentralVisitorClient } from "../src/lib/server/hikcentral/visitor";
import { guardVisitorDoorChange, prepareVisitorDoor, processVisitorDoors, processVisitorPersonDoors, visitorDoorCreate, visitorDoorQrResponse, wakeVisitorDoors } from "../src/lib/server/hikcentral/visitor-door";
import { createHikVehicleClient } from "../src/lib/server/hikcentral/visitor-vehicles";
import { visitorResources } from "../src/lib/server/resources/visitors";
import { describeVisitorDoorQr } from "../src/lib/visitor-door-qr";

const config = {
  origin: "https://hikcentral.example.invalid/artemis",
  appKey: "test-partner", appSecret: "test-secret", userId: "test-user",
};
const qrImage = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X85sAAAAASUVORK5CYII=";
const date = new Date("2035-08-10T09:00:00+06:30");

test("HikCentral location uses the unit's numeric room and configured floor", () => {
  assert.deepEqual(visitorResidentLocation({ unitNumber: "A-1003", floor: { level: 10 } }), {
    residentFloorNo: 10, residentRoomNo: 1003,
  });
  assert.deepEqual(visitorResidentLocation({ unitNumber: "A-1003B", floor: { level: 10 } }), {
    residentFloorNo: 10, residentRoomNo: undefined,
  });
  assert.deepEqual(visitorResidentLocation({ unitNumber: "Unit 0051", floor: { level: 0 } }), {
    residentFloorNo: undefined, residentRoomNo: 51,
  });
});

test("HikCentral uses the Visitor phone and preserves local and international formats", () => {
  assert.equal(visitorPersonPhone("09 123-456-789"), "09123456789");
  assert.equal(visitorPersonPhone("+95 (9) 123-456-789"), "+959123456789");
  assert.equal(visitorPersonPhone("unknown"), undefined);
});

test("visitor reservation uses the configured access level and signs the Myanmar visit window", async () => {
  const client = createHikCentralVisitorClient(config, async (url, options) => {
    const request = new Request(url, options);
    const path = "/artemis/api/visitor/v2/appointment";
    assert.equal(new URL(request.url).pathname, path);
    assert.equal(request.method, "POST");
    assert.equal(request.redirect, "error");
    const body = await request.text();
    const headers = request.headers;
    const digest = createHash("md5").update(body).digest("base64");
    const signingHeaders = headers.get("x-ca-signature-headers")!.split(",");
    assert.deepEqual(signingHeaders, ["userid", "x-ca-key", "x-ca-nonce", "x-ca-timestamp"]);
    const signature = ["POST", "application/json", digest, "application/json", headers.get("date"),
      ...signingHeaders.map(key => key + ":" + headers.get(key)), path].join("\n");
    assert.equal(headers.get("content-md5"), digest);
    assert.equal(headers.get("x-ca-signature"), createHmac("sha256", config.appSecret).update(signature).digest("base64"));
    const input = JSON.parse(body);
    assert.equal(input.appointStartTime, "2035-08-10T09:00:00+06:30");
    assert.equal(input.accessInfo.qrCodeValidNum, 1);
    assert.deepEqual(input.accessInfo.accessLevelList, [{ accessLevel: { id: 3, baseInfo: { name: "Visitor" } } }]);
    assert.equal(input.visitorInfoList[0].VisitorInfo.visitorGroupName, "Visitors");
    assert.equal(input.visitorInfoList[0].VisitorInfo.remark, "VP-015");
    return Response.json({ code: "0", data: { visitorId: "12", appointRecordId: "15" } });
  });
  assert.deepEqual(await client.reserve({
    code: "VP-015", visitorName: "Test Guest", validFrom: date, validTo: new Date(+date + 3600_000),
  }, { id: 3, name: "Visitor" }, "Visitors"), { visitorId: "12", appointRecordId: "15" });
});

test("the native visitor QR remains bytes and invalid image data is rejected", async () => {
  const client = createHikCentralVisitorClient(config, async (url, options) => {
    assert.match(String(url), /\/visitor\/qr\/get$/);
    assert.deepEqual(JSON.parse(String(options?.body)), { visitorId: "12" });
    return Response.json({ code: "0", data: { qRCodeInfo: { qrCodeImage: qrImage, validDuration: -1 } } });
  });
  const qr = await client.getQr("12");
  assert.equal(qr.image.toString("base64"), qrImage);
  assert.equal(qr.contentType, "image/png");
  assert.equal(qr.validDurationMinutes, null);
  const invalid = createHikCentralVisitorClient(config, async () =>
    Response.json({ code: "0", data: { qRCodeInfo: { qrCodeImage: "aW52YWxpZA==" } } }));
  await assert.rejects(invalid.getQr("12"), /invalid PNG or JPEG/);
});

test("Person face upload sends raw Base64 and reports HikCentral code 12 without creating a duplicate", async () => {
  const photo = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  let calls = 0;
  const client = createHikPersonClient(config, async (url, options) => {
    calls++;
    assert.match(String(url), /\/person\/face\/update$/);
    assert.deepEqual(JSON.parse(String(options?.body)), { personId: "19", faceData: photo.toString("base64") });
    return Response.json({ code: "12", msg: "The URL is not supported" });
  });
  await assert.rejects(runHikPersonAction(() => client.updateFace("19", photo), "face"), /code 12/);
  assert.equal(calls, 1);
});

test("QR status is hidden after revocation or expiration", () => {
  const pass = { type: "Single Entry", status: "Active", validTo: new Date(+date + 1000), doorCredential: { status: "Ready" } };
  assert.deepEqual(describeVisitorDoorQr(pass, "/qr", date), { status: "ready", path: "/qr" });
  assert.deepEqual(describeVisitorDoorQr({ ...pass, doorCredential: { status: "Updating" } }, "/qr", date), { status: "pending" });
  assert.deepEqual(describeVisitorDoorQr({ ...pass, status: "Revoked" }, "/qr", date), { status: "unavailable" });
  assert.deepEqual(describeVisitorDoorQr({ ...pass, status: "Checked In" }, "/qr", date), { status: "unavailable" });
  assert.deepEqual(describeVisitorDoorQr(pass, "/qr", pass.validTo), { status: "unavailable" });
  assert.equal(describeVisitorDoorQr({ ...pass, doorCredential: null }, "/qr", date), undefined);
});

function fakeQueue() {
  const job = {
    id: "test-job", serverOrigin: "https://hikcentral.example.invalid", status: "Pending",
    appointmentId: null as string | null, visitorId: null as string | null,
    personOrgIndexCode: null as string | null, personCode: null as string | null,
    personCardNo: null as string | null, personId: null as string | null,
    encryptedImage: null as string | null, imageContentType: null as string | null,
    accessLevelId: 3, accessLevelName: "Visitor", visitorGroup: "Visitors",
    validTo: new Date(Date.now() + 60_000), nextAttemptAt: new Date(0),
    pass: {
      id: "pass", hostUnitId: "unit", status: "Active", type: "Single Entry",
      code: "VP-015", visitorName: "Test Guest", phone: "09 123-456-789", validFrom: new Date(Date.now() - 5000),
      validTo: new Date(Date.now() + 45_000),
      hostUnit: { unitNumber: "A-1001", floor: { level: 10 } },
    },
  };
  const db = { visitorDoorCredential: {
    findMany: async () => [{ id: job.id }],
    findUnique: async () => ({ ...job }),
    findFirst: async ({ where }: { where: { validTo: { gt: Date }; pass: { hostUnitId: string; validTo: { gt: Date } } } }) =>
      job.status === "Ready" && job.pass.status === "Active" && where.pass.hostUnitId === job.pass.hostUnitId &&
      job.validTo > where.validTo.gt && job.pass.validTo > where.pass.validTo.gt ? job : null,
    updateMany: async ({ where, data }: { where: { id?: string; status?: string; nextAttemptAt?: Date }; data: object }) => {
      if (where.id !== job.id || (typeof where.status === "string" && where.status !== job.status) ||
          (where.nextAttemptAt && +where.nextAttemptAt !== +job.nextAttemptAt)) return { count: 0 };
      Object.assign(job, data);
      return { count: 1 };
    },
  } } as unknown as PrismaClient;
  return { db, job };
}

test("an edit queues an in-place Person update and keeps the existing QR", async () => {
  const { db, job } = fakeQueue();
  const end = new Date(Date.now() + 120_000);
  Object.assign(job, {
    status: "Ready", personOrgIndexCode: "visitor-dept", personCode: "SHVABCDEF1234567", personCardNo: "11223344",
    personId: "person-17", encryptedImage: "stored-image", imageContentType: "image/png",
  });
  const tx = {
    $queryRaw: async () => [],
    visitorPass: { findUnique: async () => ({ ...job.pass, validTo: job.validTo, doorCredential: { ...job } }) },
    visitorDoorCredential: db.visitorDoorCredential,
  } as unknown as Prisma.TransactionClient;
  const changes = { visitorName: "Updated Guest", phone: "+959123456789", validTo: end };
  await guardVisitorDoorChange(tx, job.pass.id, changes);
  Object.assign(job.pass, changes);
  assert.equal(job.status, "Updating");
  const calls: string[] = [];
  const client = createHikPersonClient(config, async (url, options) => {
    const path = new URL(String(url)).pathname;
    const body = JSON.parse(String(options?.body));
    calls.push(path.split("/").at(-1)!);
    if (path.endsWith("/personCode/personInfo")) {
      return Response.json({ code: "0", data: {
        personId: job.personId, personCode: job.personCode, orgIndexCode: job.personOrgIndexCode, cards: [{ cardNo: job.personCardNo }],
      } });
    }
    assert.match(path, /\/person\/single\/update$/);
    assert.equal(body.personId, job.personId);
    assert.equal(body.personGivenName, changes.visitorName);
    assert.equal(body.phoneNo, changes.phone);
    assert.equal(body.residentFloorNo, 10);
    assert.equal(body.residentRoomNo, 1001);
    assert.equal(Date.parse(body.endTime), Math.floor(+end / 1000) * 1000);
    assert.equal(body.cards, undefined);
    return Response.json({ code: "0" });
  });
  await processVisitorPersonDoors(db, client, Buffer.alloc(32));
  assert.deepEqual(calls, ["personInfo", "update"]);
  assert.equal(job.status, "Ready");
  assert.equal(job.encryptedImage, "stored-image");
});

test("a vehicle validity edit updates the existing plate and Person association", async () => {
  const client = createHikVehicleClient(config, async (url, options) => {
    assert.match(String(url), /\/vehicle\/single\/update$/);
    assert.deepEqual(JSON.parse(String(options?.body)), {
      vehicleId: "vehicle-17", personId: "person-17", plateNo: "YGN-4A-2091", vehicleGroupIndexCode: "visitor-vehicles",
      effectiveDate: "2026-12-24T09:30:00+06:30", expiredDate: "2026-12-24T11:45:00+06:30",
    });
    return Response.json({ code: "0" });
  });
  await client.updateValidity("vehicle-17", "person-17", "YGN-4A-2091", "visitor-vehicles",
    new Date("2026-12-24T03:00:00Z"), new Date("2026-12-24T05:15:00Z"));
});

test("mobile waits briefly for ready QR but leaves slow work running", async (t) => {
  const runtime = globalThis as typeof globalThis & { prepareVisitorDoor?: (id: string) => Promise<boolean> };
  const original = runtime.prepareVisitorDoor;
  t.after(() => { runtime.prepareVisitorDoor = original; });
  runtime.prepareVisitorDoor = async id => id === "pass";
  assert.equal(await wakeVisitorDoors("pass", 100), true);
  let finish!: (ready: boolean) => void;
  const slow = new Promise<boolean>(resolve => { finish = resolve; });
  runtime.prepareVisitorDoor = () => slow;
  assert.equal(await wakeVisitorDoors("pass", 10), false);
  finish(true);
  assert.equal(await slow, true);
});

test("the worker claims once, encrypts the QR and revokes the remote appointment", async (t) => {
  const { db, job } = fakeQueue();
  const key = Buffer.alloc(32, 1);
  const previousKey = process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY;
  process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY = key.toString("hex");
  t.after(() => {
    if (previousKey === undefined) delete process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY;
    else process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY = previousKey;
  });
  const calls: string[] = [];
  const client: ReturnType<typeof createHikCentralVisitorClient> = {
    serverOrigin: job.serverOrigin,
    assertStaticQr: async () => {},
    assertVisitorAccessLevel: async (id, name) => {
      assert.equal(id, 3);
      assert.equal(name, "Visitor");
    },
    reserve: async () => {
      calls.push("reserve");
      return { appointRecordId: "12", visitorId: "13" };
    },
    getQr: async id => {
      assert.equal(id, "13");
      return { image: Buffer.from(qrImage, "base64"), contentType: "image/png", validDurationMinutes: null };
    },
    revoke: async id => {
      assert.equal(id, "12");
      calls.push("revoke");
    },
  };

  await Promise.all([prepareVisitorDoor(db, "pass", key, undefined, client), processVisitorDoors(db, client, key)]);
  assert.deepEqual(calls, ["reserve"]);
  assert.equal(job.status, "Ready");
  assert.notEqual(job.encryptedImage, qrImage);
  await assert.rejects(visitorDoorQrResponse(db, "pass", "another-unit"), /unavailable/);
  const response = await visitorDoorQrResponse(db, "pass", "unit");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(Buffer.from(await response.arrayBuffer()).toString("base64"), qrImage);
  const mobile = await visitorDoorQrResponse(db, "pass", "unit", null);
  const etag = mobile.headers.get("etag");
  assert.ok(etag);
  assert.equal(mobile.headers.get("cache-control"), "private, no-cache");
  assert.equal(mobile.headers.get("x-visitor-qr-valid-until"), job.pass.validTo.toISOString());
  const unchanged = await visitorDoorQrResponse(db, "pass", "unit", etag);
  assert.equal(unchanged.status, 304);
  assert.equal((await unchanged.arrayBuffer()).byteLength, 0);
  await assert.rejects(visitorDoorQrResponse(db, "pass", "another-unit", etag), /unavailable/);
  const passEnd = job.pass.validTo;
  job.pass.validTo = new Date(0);
  await assert.rejects(visitorDoorQrResponse(db, "pass", "unit", etag), /unavailable/);
  job.pass.validTo = passEnd;
  job.pass.status = "Revoked";
  await assert.rejects(visitorDoorQrResponse(db, "pass", "unit", etag), /unavailable/);
  await processVisitorDoors(db, client, key);
  assert.deepEqual(calls, ["reserve", "revoke"]);
  assert.equal(job.encryptedImage, null);
  assert.equal(job.status, "Revoked");
});

test("a reservation with an unknown outcome is held for review instead of resubmitted", async () => {
  const { db, job } = fakeQueue();
  job.status = "Creating";
  const client: ReturnType<typeof createHikCentralVisitorClient> = {
    serverOrigin: job.serverOrigin,
    assertStaticQr: async () => assert.fail("the prior write outcome is unknown"),
    assertVisitorAccessLevel: async () => assert.fail("the prior write outcome is unknown"),
    reserve: async () => assert.fail("do not repeat an uncertain reservation"),
    getQr: async () => assert.fail("remote ID is unknown"),
    revoke: async () => assert.fail("remote ID is unknown"),
  };
  await processVisitorDoors(db, client, Buffer.alloc(32));
  assert.equal(job.status, "Review");
});

test("a same-day Visitor queues a Person credential through the end of the day", (t) => {
  const settings = {
    INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED: "true",
    INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ORG_ID: "visitor-dept",
    INTEGRATION_HIKCENTRAL_ORIGIN: config.origin,
    INTEGRATION_HIKCENTRAL_APP_KEY: config.appKey,
    INTEGRATION_HIKCENTRAL_APP_SECRET: config.appSecret,
    INTEGRATION_HIKCENTRAL_USER_ID: config.userId,
    INTEGRATION_HIKCENTRAL_PILOT_UNIT_ID: "unit",
    INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY: Buffer.alloc(32, 1).toString("hex"),
  };
  const values = Object.keys(settings).map(name => [name, process.env[name]] as const);
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [name, value] of values) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const pass = visitorResources["visitor-passes"].schema.parse({
    visitorName: "Guest", hostUnitId: "unit", validFrom: "2035-08-10", validTo: "2035-08-10",
  }) as Parameters<typeof visitorDoorCreate>[0];
  assert.equal(pass.validFrom.toISOString(), "2035-08-09T17:30:00.000Z");
  assert.equal(pass.validTo.toISOString(), "2035-08-10T17:29:59.999Z");
  const job = visitorDoorCreate(pass)?.create;
  assert.equal(job?.personOrgIndexCode, "visitor-dept");
  assert.match(job?.personCode ?? "", /^SHV[A-F0-9]{13}$/);
  assert.match(job?.personCardNo ?? "", /^\d{8}$/);
  assert.equal(job?.serverOrigin, "https://hikcentral.example.invalid");
  assert.equal(job?.appointmentId, undefined);
});

test("the Person worker creates one temporary Person, serves its QR and removes the Person on revocation", async (t) => {
  const { db, job } = fakeQueue();
  Object.assign(job, { personOrgIndexCode: "visitor-dept", personCode: "SHVABCDEF1234567", personCardNo: "11223344" });
  const key = Buffer.alloc(32, 1);
  const previousKey = process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY;
  process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY = key.toString("hex");
  t.after(() => {
    if (previousKey === undefined) delete process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY;
    else process.env.INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY = previousKey;
  });
  const calls: string[] = [];
  const client = createHikPersonClient(config, async (url, options) => {
    const prefix = "/artemis/api/resource/v1/person/";
    const path = new URL(String(url)).pathname;
    assert.ok(path.startsWith(prefix));
    const operation = path.slice(prefix.length);
    const body = JSON.parse(String(options?.body));
    calls.push(operation);
    let data: unknown = "";
    switch (operation) {
      case "qrcodeconfig/get":
        data = { type: 0 };
        break;
      case "single/add":
        assert.equal(body.personCode, job.personCode);
        assert.equal(body.orgIndexCode, job.personOrgIndexCode);
        assert.equal(body.residentFloorNo, 10);
        assert.equal(body.residentRoomNo, 1001);
        assert.equal(body.phoneNo, "09123456789");
        assert.equal(body.remark, undefined);
        assert.deepEqual(body.cards, [{ cardNo: job.personCardNo }]);
        assert.equal(Date.parse(body.endTime), Math.floor(+job.validTo / 1000) * 1000);
        data = "person-17";
        break;
      case "personId/personInfo":
      case "personCode/personInfo":
        data = { personId: "person-17", personCode: job.personCode, orgIndexCode: job.personOrgIndexCode, cards: [{ cardNo: job.personCardNo }] };
        break;
      case "staticqrcode/get":
        assert.deepEqual(body, { data: { cardNo: job.personCardNo } });
        data = { qrcode: qrImage };
        break;
      case "single/delete":
        assert.deepEqual(body, { personId: "person-17" });
        break;
      default:
        assert.fail(operation);
    }
    return Response.json({ code: "0", data });
  });

  await Promise.all([prepareVisitorDoor(db, "pass", key, client), processVisitorPersonDoors(db, client, key)]);
  assert.equal(await prepareVisitorDoor(db, "pass", key, client), true);
  assert.equal(job.personId, "person-17");
  assert.equal(calls.filter(path => path === "single/add").length, 1);
  assert.equal(job.status, "Ready");
  assert.notEqual(job.encryptedImage, qrImage);
  assert.equal(Buffer.from(await (await visitorDoorQrResponse(db, "pass", "unit")).arrayBuffer()).toString("base64"), qrImage);
  job.pass.status = "Revoked";
  await assert.rejects(visitorDoorQrResponse(db, "pass", "unit"), /unavailable/);
  await processVisitorPersonDoors(db, client, key);
  assert.deepEqual(calls.slice(-2), ["personCode/personInfo", "single/delete"]);
  assert.equal(job.status, "Revoked");
  assert.equal(job.encryptedImage, null);
});

test("a new pass can finish without scanning the queue or waiting for vehicles", async () => {
  const { db, job } = fakeQueue();
  Object.assign(job, { personOrgIndexCode: "visitor-dept", personCode: "SHVABCDEF1234567", personCardNo: "11223344" });
  const client = createHikPersonClient(config, async url => {
    const path = new URL(String(url)).pathname;
    const data = path.endsWith("/qrcodeconfig/get") ? { type: 0 }
      : path.endsWith("/single/add") ? "person-17"
      : path.endsWith("/personId/personInfo") ? { personId: "person-17", personCode: job.personCode, cards: [{ cardNo: job.personCardNo }] }
      : { qrcode: qrImage };
    return Response.json({ code: "0", data });
  });
  assert.equal(await prepareVisitorDoor(db, "pass", Buffer.alloc(32), client), true);
  assert.equal(job.status, "Ready");
});

test("an uncertain Person create is recovered by the persisted code and card", async () => {
  const { db, job } = fakeQueue();
  Object.assign(job, { status: "Creating", personOrgIndexCode: "visitor-dept", personCode: "SHVABCDEF1234567", personCardNo: "11223344" });
  const client = createHikPersonClient(config, async (url) => {
    assert.match(String(url), /\/personCode\/personInfo$/);
    return Response.json({ code: "0", data: {
      personId: "person-17", personCode: job.personCode, orgIndexCode: job.personOrgIndexCode, cards: [{ cardNo: job.personCardNo }],
    } });
  });
  await processVisitorPersonDoors(db, client, Buffer.alloc(32));
  assert.equal(job.status, "Reserved");
  assert.equal(job.personId, "person-17");
});
