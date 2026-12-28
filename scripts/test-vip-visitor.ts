import { employeeRoleWhere } from "../src/lib/server/employee-role";
// Run with node --env-file=.env --import tsx --test scripts/test-vip-visitor.ts
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile, utimes, unlink, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { vipPhoto } from "../src/lib/server/vip-photo";
import { configuredSources, createVisitorScanner } from "../src/lib/server/visitor-image-watcher";
import { updateParkingTask } from "../src/lib/server/parking-arrival";
import { rolePermissions } from "../src/lib/service-permissions";

test("the local LPR Allowlist is watched as a local drop when configured explicitly", (t) => {
  const folder = join(process.cwd(), "ftp", "LPR", "Allowlist");
  const previous = process.env.VIP_LPR_IMAGE_ALLOWED_FOLDER;
  process.env.VIP_LPR_IMAGE_ALLOWED_FOLDER = folder;
  t.after(() => {
    if (previous === undefined) delete process.env.VIP_LPR_IMAGE_ALLOWED_FOLDER;
    else process.env.VIP_LPR_IMAGE_ALLOWED_FOLDER = previous;
  });
  assert.deepEqual(configuredSources().filter(source => source.folder === folder && source.kind === "parking"), [
    { folder, kind: "parking", localDrop: true },
  ]);
});

test("a missing local parking drop is picked up after it is created", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "parking-drop-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folder = join(root, "VIP");
  const file = join(folder, "QA123_FULL.jpg");
  let lookups = 0;
  const db = {
    parkingArrival: { findFirst: async () => { lookups++; return { id: "existing" }; } },
  } as unknown as typeof prisma;
  const scan = createVisitorScanner([{ folder, kind: "parking", localDrop: true, since: "" }], db);

  assert.deepEqual(await scan(), { failures: 0 });
  assert.equal(lookups, 0);
  await mkdir(folder);
  await writeFile(file, Buffer.from([255, 216, 255, 217]));
  await utimes(file, 1700000000, 1700000000);
  assert.deepEqual(await scan(), { failures: 0 });
  assert.equal(lookups, 1);
});

test("VIP LPR cutoff, assignment and distinct web/mobile titles for VIP, Allowlist and Temporary", async t => {
  const folder = await mkdtemp(join(tmpdir(), "vip-lpr-"));
  const file = join(folder, "QA123_gate_FULL.jpg");
  const crop = join(folder, "QA123_gate_PLATE.jpg");
  const env = { ...process.env };
  t.after(async () => {
    for (const key of ["VIP_FACE_IMAGE_FOLDER", "VIP_FACE_IMAGE_SINCE", "VIP_LPR_IMAGE_FOLDER", "VIP_LPR_IMAGE_ALLOWED_FOLDER", "VIP_LPR_IMAGE_ALLOWED_SINCE", "VIP_LPR_IMAGE_VIP_FOLDER", "VIP_LPR_IMAGE_SINCE", "VIP_LPR_IMAGE_VIP_SINCE", "VIP_LPR_IMAGE_VIO_SINCE"]) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    await unlink(crop);
    await unlink(file);
    await rmdir(folder);
  });
  await writeFile(file, Buffer.from([255, 216, 255, 217]));
  await utimes(file, 1700000000, 1700000000);
  await writeFile(crop, Buffer.from([255, 216, 255, 217]));
  await utimes(crop, 1700000010, 1700000010);
  process.env.VIP_LPR_IMAGE_VIP_FOLDER = folder;
  process.env.VIP_LPR_IMAGE_SINCE = "2030-01-01T00:00:00Z";
  delete process.env.VIP_LPR_IMAGE_VIP_SINCE;
  process.env.VIP_LPR_IMAGE_VIO_SINCE = "2023-11-14T22:13:21Z";
  const source = () => configuredSources().filter(s => s.folder === folder);
  assert.equal(source().length, 1);
  assert.equal(source()[0].kind, "parking");
  assert.equal(source()[0].since, process.env.VIP_LPR_IMAGE_VIO_SINCE);
  const alerts: string[] = [];
  const jobs: { staffId: string; title: string; body: string; data: Record<string, string> }[] = [];
  let expectedRoles = ["Parking"];
  const staff = [{ id: "parking1" }, { id: "parking2" }];
  let stored = false;
  const tx = {
    $queryRaw: async () => [],
    vipIdentity: { findUnique: async () => null, findMany: async () => [] },
    counter: { upsert: async () => ({ value: 1 }) },
    staff: { findMany: async ({ where }: any) => {
      assert.equal(where.status, "Active");
      assert.equal(where.OR[0].role.is.status, "Active");
      assert.deepEqual(where.OR[0].role.is.name.in, expectedRoles);
      return staff;
    } },
    parkingArrival: { findUnique: async () => null, create: async ({ data }: any) => { stored = true; return { ...data, id: "parking" }; } },
    vipVisitor: { create: async ({ data }: any) => ({ ...data, id: "req" }) },
    workOrder: { create: async ({ data }: any) => {
      assert.deepEqual(data.assignees.create, staff.map(({ id }) => ({ staffId: id })));
      return { ...data, id: "task" };
    } },
    user: { findMany: async () => [{ id: "web-admin", role: { permissions: ["maintenance"] } }] },
    notification: { create: async ({ data }: any) => alerts.push(data.title) },
    pushDelivery: { create: async ({ data }: any) => jobs.push(data) },
    visitorImageImport: { create: async () => { stored = true; } },
  };
  const db = {
    parkingArrival: { findFirst: async () => stored ? { id: "parking" } : null },
    visitorImageImport: { findFirst: async () => stored ? { requestId: "req" } : null },
    $transaction: async (run: (client: typeof tx) => Promise<boolean>) => run(tx),
  } as unknown as typeof prisma;
  const scan = async () => assert.equal((await createVisitorScanner(source(), db)())?.failures, 0);
  await scan();
  assert.equal(jobs.length, 0);
  process.env.VIP_LPR_IMAGE_VIP_SINCE = "2023-11-14T22:13:20Z";
  await scan();
  await scan();
  assert.deepEqual(alerts, Array(3).fill("VIP · Pending"));
  assert.deepEqual(jobs.map(j => j.staffId), ["parking1", "parking2"]);
  for (const job of jobs) {
    assert.equal(job.data.type, "VIP_REQUEST_ASSIGNED");
    assert.equal(job.data.host, "LPR");
    assert.equal(job.data.visitorName, "QA123");
    assert.equal(job.title, "VIP · Pending");
    assert.equal(job.data.plateNumber, "QA123");
    assert.equal(job.data.parkingStatus, "Pending");
    assert.equal(job.data.location, "Parking");
    assert.ok(job.body.includes("QA123"));
  }

  for (const [kind, webTitle, title] of [
    ["parking", "Parking · Pending", "Parking · Pending"],
    ["lpr-image", "VIP Car", "New VIP Visitor"],
    ["face-image", "Visitor", "New VIP Visitor"],
  ] as const) {
    stored = false;
    jobs.length = alerts.length = 0;
    if (kind !== "parking") {
      expectedRoles = ["Manager", "Security"];
      staff.splice(0, staff.length, { id: "security" }, { id: "manager" });
      process.env.VIP_LPR_IMAGE_SINCE = "2023-11-14T22:13:20Z";
      process.env.VIP_FACE_IMAGE_SINCE = "2023-11-14T22:13:20Z";
    }
    const key = kind === "face-image" ? "VIP_FACE_IMAGE_FOLDER" :
      kind === "lpr-image" ? "VIP_LPR_IMAGE_FOLDER" : "VIP_LPR_IMAGE_ALLOWED_FOLDER";
    process.env[key] = folder;
    delete process.env.VIP_LPR_IMAGE_VIP_FOLDER;
    delete process.env.VIP_LPR_IMAGE_ALLOWED_SINCE;
    const input = source().filter(s => s.kind === kind);
    assert.equal(input.length, 1);
    assert.equal((await createVisitorScanner(input, db)())?.failures, 0);
    assert.deepEqual(alerts, [webTitle, title, title]);
    assert.deepEqual(jobs.map(job => job.title), [title, title]);
  }
});

test("VIP camera imports, deduplication and assignment notifications (rollback)", async () => {
  const folder = await mkdtemp(join(tmpdir(), "vip-test-"));
  const name = randomUUID().toUpperCase();
  const files = [name + "_CH1_20261215_120000_000_test.jpg", name + "_plate.jpg"];
  const rollback = new Error("rollback");
  delete process.env.VIP_LPR_SINCE;
  delete process.env.ZTECH_VIP_SINCE;
  try {
    for (const file of files) {
      const path = join(folder, file);
      await writeFile(path, Buffer.from([255, 216, 255, 217]));
      await utimes(path, 1700000000, 1700000000);
    }
    await assert.rejects(prisma.$transaction(async tx => {
      const db = { parkingArrival: tx.parkingArrival, visitorImageImport: tx.visitorImageImport, $transaction: (run: (client: Prisma.TransactionClient) => Promise<boolean>) => run(tx) } as unknown as typeof prisma;
      for (const [index, type] of (["FACE", "ALPR"] as const).entries()) {
        const id = await tx.vipIdentity.create({ data: { type, code: type + name, identifier: name, displayName: name } });
        const kind = type === "FACE" ? "ztech" : "lpr";
        const other = join(folder, files[1 - index]);
        await utimes(other, new Date(), new Date(Date.now() + 60000));
        await utimes(join(folder, files[index]), 1700000000, 1700000000);
        for (let i = 0; i < 2; i++) await createVisitorScanner([{ folder, kind }], db)();
        const rows = await tx.vipVisitor.findMany({ where: { vipIdentityId: id.id } });
        assert.equal(rows.length, 1);
        const [row] = rows;
        assert.match(row.code, /^VIP-\d+$/);
        assert.equal(row.host, index ? "LPR" : "Face");
        assert.equal(row.registeredAt.toISOString(), index ? "2023-11-14T22:13:20.000Z" : "2026-12-15T05:30:00.000Z");
        const tasks = await tx.workOrder.findMany({ where: { vipId: row.id }, include: { assignees: true } });
        assert.equal(tasks.length, 1);
        const notices = await tx.notification.findMany({ where: { vipId: row.id } });
        const staffNotices = notices.filter(n => n.staffId);
        assert.equal(staffNotices.length, tasks[0].assignees.length);
        const pushes = await tx.pushDelivery.findMany({ where: { data: { path: ["requestId"], equals: row.id } } });
        assert.equal(pushes.length, staffNotices.length);
        for (const push of pushes) {
          assert.ok(push.body.startsWith(row.code + ":"));
          assert.ok(push.body.includes(row.host!));
          assert.ok(push.body.includes(name));
          assert.equal((push.data as Prisma.JsonObject).visitorName, name);
          assert.equal((push.data as Prisma.JsonObject).requestCode, row.code);
          assert.equal((push.data as Prisma.JsonObject).location, tasks[0].location);
          assert.ok(Object.values(push.data as Prisma.JsonObject).every(value => typeof value === "string"));
          assert.equal((push.data as Prisma.JsonObject).capturedAt, row.registeredAt.toISOString());
        }
        console.log(row.host, notices.length, "staff notifications queued in test transaction");
      }
      const expected = await tx.staff.findMany({
        where: { status: "Active", ...employeeRoleWhere({ in: ["Manager", "Security"], mode: "insensitive" }) },
        select: { id: true },
      });
      for (const [index, kind] of (["face-image", "lpr-image"] as const).entries()) {
        const file = name + index + "_gate_image.jpg";
        const path = join(folder, file);
        files.push(file);
        await writeFile(path, Buffer.from([255, 216, 255, 217]));
        await utimes(path, 1700000000, 1700000000);
        const before = await tx.vipVisitor.count();
        const cutoff = kind === "face-image" ? "VIP_FACE_IMAGE_SINCE" : "VIP_LPR_IMAGE_SINCE";
        process.env[cutoff] = "2023-11-14T22:13:21Z";
        assert.equal((await createVisitorScanner([{ folder, kind }], db)())?.failures, 0);
        assert.equal(await tx.vipVisitor.count(), before);
        process.env[cutoff] = "2023-11-14T22:13:20Z";
        for (let i = 0; i < 2; i++) await createVisitorScanner([{ folder, kind }], db)();
        assert.equal(await tx.vipVisitor.count(), before + 1);
        const [link] = await tx.$queryRaw<{ requestId: string }[]>`SELECT "requestId" FROM "VisitorImageImport" WHERE "path" = ${path.toLowerCase()}`;
        const where = { requestId: link.requestId };
        const saved = await tx.visitorImageImport.findUniqueOrThrow({ where });
        assert.equal(saved.imageBase64, Buffer.from([255, 216, 255, 217]).toString("base64"));
        assert.equal(await vipPhoto({ ...saved, path: path + ".missing.jpg" }, db), saved.imageBase64);
        const legacy = await tx.visitorImageImport.update({ where, data: { path, imageBase64: null } });
        assert.equal(await vipPhoto(legacy, db), saved.imageBase64);
        assert.equal((await tx.visitorImageImport.update({ where, data: { path: saved.path } })).imageBase64, saved.imageBase64);
        const row = await tx.vipVisitor.findUniqueOrThrow({ where: { id: link.requestId } });
        assert.equal(row.host, index ? "LPR" : "Face");
        assert.equal(row.vipIdentityId, null);
        const task = await tx.workOrder.findFirstOrThrow({ where: { vipId: row.id }, include: { assignees: true } });
        assert.deepEqual(task.assignees.map(a => a.staffId).sort(), expected.map(s => s.id).sort());
        assert.equal(await tx.notification.count({ where: { vipId: row.id, staffId: { not: null } } }), expected.length);
        const jobs = await tx.pushDelivery.findMany({ where: { data: { path: ["taskId"], equals: task.id } } });
        assert.equal(jobs.length, expected.length);
        for (const job of jobs) {
          assert.equal((job.data as Prisma.JsonObject).visitorName, name + index);
          assert.equal((job.data as Prisma.JsonObject).host, row.host);
          assert.ok(job.body.includes(row.code + ": " + name + index + " · "));
        }
        assert.equal(await tx.maintenanceRequest.count({ where: { id: row.id } }), 0);
        assert.equal(task.requestId, null);
        await tx.vipVisitor.update({ where: { id: row.id }, data: { status: "Completed" } });
        assert.equal((await tx.vipVisitor.findUniqueOrThrow({ where: { id: link.requestId } })).host, row.host);
      }
      const parkingRole = await tx.role.upsert({
        where: { name: "Parking" }, create: { code: name, name: "Parking" }, update: { status: "Active" },
      });
      const person = await tx.staff.create({ data: { name, code: name, roleId: parkingRole.id } });
      const parkingStaff = await tx.staff.findMany({
        where: { status: "Active", ...employeeRoleWhere({ equals: "Parking", mode: "insensitive" }) },
      });
      const capture = "3I3295_20261217_171033_485_04d52a50";
      const path = join(folder, capture + "_FULL.jpg");
      for (const suffix of ["_PLATE.jpg", "_1.jpg", "_2.jpg", "_10.jpg", ".jpg", "_FULL_PLATE.jpg", "_FULL.jpg"]) {
        const file = capture + suffix;
        files.push(file);
        await writeFile(join(folder, file), Buffer.from([255, 216, 255, 217]));
        await utimes(join(folder, file), 1700000000, 1700000000);
      }
      const before = await tx.vipVisitor.count();
      process.env.VIP_LPR_IMAGE_ALLOWED_SINCE = "2023-11-14T22:13:21Z";
      assert.equal((await createVisitorScanner([{ folder, kind: "parking" }], db)())?.failures, 0);
      assert.equal(await tx.vipVisitor.count(), before);
      // Newly copied local files qualify even when their original mtime is older.
      for (let i = 0; i < 2; i++) {
        assert.equal((await createVisitorScanner([{ folder, kind: "parking", localDrop: true }], db)())?.failures, 0);
      }
      assert.equal(await tx.vipVisitor.count(), before);
      const task = await tx.workOrder.findFirstOrThrow({
        where: { parking: { path: path.toLowerCase() } }, include: { assignees: true },
      });
      assert.equal(task.status, "Pending");
      const ids = parkingStaff.map(p => p.id).sort();
      assert.deepEqual(task.assignees.map(a => a.staffId).sort(), ids);
      const notices = await tx.notification.findMany({ where: { parkingId: task.parkingId } });
      assert.deepEqual(notices.filter(n => n.staffId).map(n => n.staffId).sort(), ids);
      const webUsers = await tx.user.findMany({
        where: { status: "Active", role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } } },
        select: { id: true, role: { select: { permissions: true } } },
      });
      const officeRecipients = webUsers
        .filter(user => rolePermissions(user.role?.permissions).includes("maintenance") &&
          !parkingStaff.some(person => person.userId === user.id))
        .map(user => user.id).sort();
      assert.deepEqual(notices.filter(n => !n.staffId).map(n => n.userId).sort(), officeRecipients);
      const jobs = await tx.pushDelivery.findMany({ where: { data: { path: ["taskId"], equals: task.id } } });
      assert.deepEqual(jobs.map(j => j.staffId).sort(), ids);
      assert.match(jobs[0].body, /3I3295 .*2026-12-17 17:10:33 MMT/);
      assert.equal(task.vipId, null);
      assert.equal(task.requestId, null);
      const completed = await updateParkingTask(tx, { ...person, user: null, role: parkingRole }, task.id, "Completed");
      assert.equal(completed.result.status, "Completed");
      assert.equal(completed.bill?.amount.toNumber(), 2000);
      throw rollback;
    }, { timeout: 20000 }), error => error === rollback);
  } finally {
    for (const file of files) await unlink(join(folder, file));
    await rmdir(folder);
    await prisma.$disconnect();
  }
});
