import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../src/app/api/mobile/access-control/door/route";
import { prisma } from "../src/lib/prisma";
import { issueToken } from "../src/lib/server/mobile-auth";

test("pilot door requires a scoped session and a confirmed single-door result", async t => {
  const env = process.env;
  const find = prisma.resident.findUnique;
  const transaction = prisma.$transaction;
  t.after(() => {
    process.env = env;
    prisma.resident.findUnique = find;
    prisma.$transaction = transaction;
  });
  process.env = { ...env, PORT: "3000", NEXTAUTH_URL: "http://localhost:3000", NEXTAUTH_SECRET: "test-key",
    HIKCENTRAL_PILOT_DOOR_UNIT_ID: "u1", INTERCOM_MOBILE_PASSWORD: "",
    HIKCENTRAL_PILOT_DOOR_ENABLED: "false", HIKCENTRAL_PILOT_DOOR_INDEX_CODE: "door1",
    INTEGRATION_HIKCENTRAL_ORIGIN: "https://central.example", INTEGRATION_HIKCENTRAL_USER_ID: "test",
    INTEGRATION_HIKCENTRAL_APP_KEY: "mock", INTEGRATION_HIKCENTRAL_APP_SECRET: "mock" };
  prisma.resident.findUnique = (async ({ where }: { where: { id: string } }) => ({
    id: where.id, name: "Test", appPassword: "hash", status: where.id === "inactive" ? "Inactive" : "Active",
    unitId: where.id === "other" ? "u2" : where.id === "unassigned" ? null : "u1",
  })) as unknown as typeof find;
  prisma.$transaction = (async () => undefined) as unknown as typeof transaction;
  const sent: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    sent.push([url.pathname, JSON.parse(String(init.body))]);
    return Response.json({ code: "0", data: [[{ doorIndexCode: "door1", controlResultCode: sent.length === 3 ? 1 : 0 }]] });
  });
  const send = async (body: object, id = "pilot") => (await POST(new Request("http://192.168.16.145:3000/api/mobile/access-control/door", {
    method: "POST", headers: id ? { Authorization: "Bearer " + issueToken(id, "hash") } : {}, body: JSON.stringify(body),
  }))).status;
  const open = { action: "open" };
  assert.equal(await send(open, ""), 401);
  assert.equal(await send(open, "other"), 403);
  assert.equal(await send(open, "inactive"), 401);
  assert.equal(await send(open, "unassigned"), 400);
  assert.equal(await send(open), 503);
  process.env.HIKCENTRAL_PILOT_DOOR_ENABLED = "true";
  for (const origin of ["https://pilot.example:8443", "http://localhost:3001", "https://pilot.example"]) {
    const blocked = await POST(new Request(origin + "/api/mobile/access-control/door", {
      method: "POST", headers: { Authorization: "Bearer " + issueToken("pilot", "hash") }, body: JSON.stringify(open),
    }));
    assert.equal(blocked.status, 503);
    assert.equal((await blocked.json()).details.code, "DOOR_ORIGIN_REQUIRED");
  }
  process.env.PORT = "3001";
  assert.equal(await send(open), 503);
  process.env.PORT = "3000";
  process.env.NEXTAUTH_URL = "https://pilot.example:3000";
  assert.equal(await send(open), 503);
  process.env.NEXTAUTH_URL = "http://localhost:3000";
  assert.equal(sent.length, 0);
  process.env.HIKCENTRAL_PILOT_DOOR_UNIT_ID = " ";
  assert.equal(await send(open), 503);
  process.env.HIKCENTRAL_PILOT_DOOR_UNIT_ID = "u1";
  assert.equal(await send(open, "other"), 403);
  assert.equal(await send({ ...open, doorIndexCode: "other" }), 400);
  assert.equal(await send({ action: "hold" }), 400);
  assert.equal(await send(open), 200);
  assert.equal(await send(open), 429);
  let now = Date.now() + 6000;
  t.mock.method(Date, "now", () => now);
  assert.equal(await send({ action: "close" }, "second-resident"), 200);
  now += 6000;
  assert.equal(await send(open), 502);
  assert.deepEqual(sent, [2, 1, 2].map(controlType => ["/artemis/api/acs/v1/door/doControl", { doorIndexCodes: ["door1"], controlType }]));
});
