import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import sharp from "sharp";
import { issueStaffToken } from "../src/lib/server/mobile-auth";

loadEnvConfig(process.cwd());
const base = process.env.SERVICE_TEST_URL ?? "http://127.0.0.1:3114";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
assert.ok(["127.0.0.1", "localhost"].includes(new URL(process.env.DATABASE_URL!).hostname));
const db = new PrismaClient();
const staffIds: string[] = [];
const code = "test-photo-" + randomUUID();
const path = "/api/mobile/staff/requests";

async function test() {
  const mobilePassword = await hash(randomUUID(), 4);
  const role = await db.role.create({ data: { code, name: code, permissions: ["maintenance"] } });
  for (const name of ["assigned", "other"]) {
    const staff = await db.staff.create({ data: { name, code: code + name, roleId: role.id, mobilePassword } });
    staffIds.push(staff.id);
  }
  const { id } = await db.workOrder.create({ data: { code, task: "Photo check", location: "Test", staffId: staffIds[0] } });
  const headers = (i = 0) => ({ Authorization: "Bearer " + issueStaffToken(staffIds[i], mobilePassword) });
  const picture = (background: string) => sharp({ create: { width: 8, height: 8, channels: 3, background } }).png().toBuffer();
  const readColumns = async () => {
    const [row] = await db.$queryRaw<{ startPhoto: Buffer | null; completionPhoto: Buffer | null; status: string }[]>`
      SELECT "startPhoto", "completionPhoto", status FROM "WorkOrder" WHERE id = ${id}`;
    return row;
  };
  const update = (startPhoto: string, i = 0) => fetch(base + path, {
    method: "PATCH", headers: { ...headers(i), "Content-Type": "application/json" },
    body: JSON.stringify({ id, status: "In Progress", startPhoto }),
  });
  assert.equal((await update("invalid")).status, 400);
  const red = (await picture("red")).toString("base64");
  assert.equal((await update(red, 1)).status, 404);
  assert.deepEqual(await readColumns(), { startPhoto: null, completionPhoto: null, status: "Pending" });
  const start = await fetch(base + path, { method: "PATCH", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ id, status: "In Progress", starImage: red }) });
  assert.equal(start.status, 200);
  const initial = await start.json();
  assert.ok(initial.before_image);
  assert.equal(initial.starImage, initial.before_image);
  assert.equal(initial.startImage, initial.before_image);
  assert.equal(initial.startPhoto, initial.before_image);
  assert.equal(initial.completionPhoto, null);
  const legacy = await fetch(base + path, { method: "PATCH", headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ id, status: "In Progress", before_image: red }) });
  assert.equal((await legacy.json()).startPhoto, initial.startPhoto);
  assert.equal(initial.after_image, null);
  const started = await readColumns();
  assert.ok(started.startPhoto?.length);
  assert.equal(started.completionPhoto, null);
  const body = new FormData();
  body.set("id", id);
  body.set("status", "Done");
  body.set("completionImage", new Blob([new Uint8Array(await picture("blue"))], { type: "image/png" }), "after.png");
  const end = await fetch(base + path, { method: "POST", headers: headers(), body });
  assert.equal(end.status, 200);
  const final = await end.json();
  assert.equal(final.status, "Completed");
  assert.equal(final.before_image, initial.before_image);
  assert.ok(final.after_image);
  assert.equal(final.completionImage, final.after_image);
  assert.equal(final.completionPhoto, final.after_image);
  assert.equal(final.startPhoto, initial.startPhoto);
  const completed = await readColumns();
  assert.deepEqual(completed.startPhoto, started.startPhoto);
  assert.ok(completed.completionPhoto?.length);
  assert.notDeepEqual(completed.completionPhoto, completed.startPhoto);
  const list = await (await fetch(base + path + "?all=true", { headers: headers() })).json();
  assert.equal(list.find((row: {id: string}) => row.id === id).after_image, final.after_image);
  for (const url of [final.before_image, final.after_image]) {
    assert.equal((await fetch(base + url)).status, 401);
    assert.equal((await fetch(base + url, { headers: headers(1) })).status, 404);
    const response = await fetch(base + url, { headers: headers() });
    assert.equal(response.headers.get("content-type"), "image/jpeg");
    const [r,,b] = await sharp(Buffer.from(await response.arrayBuffer())).raw().toBuffer();
    assert.equal(r > b, url === initial.before_image);
  }
  console.log("Task photo lifecycle and access checks passed");
}

test().finally(async () => {
  await db.workOrder.deleteMany({ where: { code } });
  await db.staff.deleteMany({ where: { id: { in: staffIds } } });
  await db.role.deleteMany({ where: { code } });
  await db.$disconnect();
}).catch(error => { console.error(error); process.exitCode = 1; });
