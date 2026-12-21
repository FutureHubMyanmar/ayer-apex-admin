import assert from "node:assert/strict";
import { test } from "node:test";
import { GET, POST } from "../src/app/api/mobile/intercom/route";
import { GET as authorize } from "../src/app/api/mobile/intercom/authorize/route";
import { GET as threeCx } from "../src/app/api/mobile/intercom/3cx/route";
import { prisma } from "../src/lib/prisma";
import { issueToken, issueStaffToken } from "../src/lib/server/mobile-auth";
import { validIntercomTicket } from "../src/lib/server/mobile-intercom";

test("mobile gate credentials and WSS upgrades are scoped to the designated pilot", async t => {
  const saved = process.env;
  process.env = { ...saved, NEXTAUTH_URL: "https://pilot.example:8443", NEXTAUTH_SECRET: "test-key",
    INTERCOM_PILOT_UNIT_ID: "u1", INTERCOM_MOBILE_PASSWORD: "a".repeat(48) };
  t.after(() => { process.env = saved; });
  let unitId: string | null = "u1";
  let eligible = ["pilot"];
  const findMany = prisma.resident.findMany;
  prisma.resident.findMany = (async ({ where }: { where: { unitId: string; status: string } }) => {
    assert.equal(where.unitId, "u1");
    assert.equal(where.status, "Active");
    return eligible.map(id => ({ id, phone: "09123456789" }));
  }) as unknown as typeof findMany;
  t.after(() => { prisma.resident.findMany = findMany; });
  const original = prisma.resident.findUnique;
  prisma.resident.findUnique = (async ({ where }: { where: { id: string } }) => ({
    id: where.id, appPassword: "hash", status: "Active", unitId,
  })) as unknown as typeof original;
  t.after(() => { prisma.resident.findUnique = original; });
  const request = (token?: string, method = "POST") => new Request("https://pilot.example/api/mobile/intercom?unitId=u1", {
    method, headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const token = issueToken("pilot", "hash");
  Object.assign(process.env, {
    INTERCOM_3CX_RECEIVER_EXTENSION:"640", INTERCOM_3CX_GATE_EXTENSION:"620",
    INTERCOM_3CX_ADDITIONAL_GATE_EXTENSIONS:"610,101", INTERCOM_3CX_SIP_IP:"192.0.2.1",
    INTERCOM_3CX_SIP_PORT:"5060", INTERCOM_3CX_SIP_DOMAIN:"pbx.example",
    INTERCOM_3CX_MEDIA_IP:"", INTERCOM_3CX_SIP_PASSWORD:"test-password",
    INTERCOM_3CX_SIP_AUTH_ID:"test-user", INTERCOM_3CX_TLS_LISTENER:"1",
  });
  const config = (bearer?:string) => threeCx(request(bearer, "GET"));
  assert.equal((await config()).status,401);
  assert.equal((await config(issueStaffToken("pilot","hash"))).status,401);
  assert.equal((await config(issueToken("other","hash"))).status,403);
  const insecure = new Request("http://pilot.example/api/mobile/intercom/3cx", {
    headers: { Authorization: `Bearer ${token}`, "X-Forwarded-Proto": "https" },
  });
  assert.equal((await threeCx(insecure)).status,403);
  delete process.env.INTERCOM_3CX_TLS_LISTENER;
  assert.equal((await config(token)).status,403);
  process.env.INTERCOM_3CX_TLS_LISTENER = "1";
  delete process.env.INTERCOM_3CX_SIP_PASSWORD;
  assert.equal((await config(token)).status,503);
  process.env.INTERCOM_3CX_SIP_PASSWORD = "test-password";
  const mobile = await config(token);
  assert.equal(mobile.status,200);
  assert.match(mobile.headers.get("cache-control")!, /no-store/);
  assert.deepEqual(await mobile.json(), {
    mode:"foreground", gateNumber:"620", allowedCallers:["620","610","101"],
    sip:{extension:"640", authId:"test-user", password:"test-password", uri:"sip:640@pbx.example", host:"192.0.2.1", port:5060, transport:"udp"},
    media:{audio:"sendrecv", video:"recvonly", videoCodec:"H264"},
  });
  assert.equal((await POST(request())).status, 401);
  assert.equal((await POST(request(issueStaffToken("pilot", "hash")))).status, 401);
  assert.equal((await POST(request(issueToken("other", "hash")))).status, 403);
  unitId = "u2";
  assert.equal((await config(token)).status,403);
  assert.equal((await POST(request(token))).status, 403);
  unitId = null;
  assert.equal((await POST(request(token))).status, 400);
  unitId = "u1";
  assert.deepEqual(await (await GET(request(token, "GET"))).json(), {
    available: true, liveVideo: true, twoWayAudio: true, mode: "foreground",
  });
  const response = await POST(request(token));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control")!, /no-store/);
  const { sip } = await response.json();
  assert.equal(sip.uri, "sip:6400@pilot.example");
  assert.equal(sip.webSocketUrl, "wss://pilot.example:8443/intercom/ws");
  assert.equal(sip.password, process.env.INTERCOM_MOBILE_PASSWORD);
  const check = async (value: string) => (await authorize(request(value, "GET"))).status;
  assert.equal(await check(token), 401);
  assert.equal(await check(sip.ticket), 204);
  assert.equal(await check(sip.ticket + "x"), 401);
  assert.equal(await validIntercomTicket("Bearer " + sip.ticket, Date.parse(sip.ticketExpiresAt)), false);
  eligible = [];
  assert.equal(await check(sip.ticket), 401);
  assert.equal((await POST(request(token))).status, 503);
  eligible = ["pilot", "other"];
  assert.equal((await config(token)).status,503);
  assert.equal((await POST(request(token))).status, 503);
  assert.equal(await check(sip.ticket), 401);
  eligible = ["other"];
  assert.equal(await check(sip.ticket), 401);
  assert.equal((await POST(request(token))).status, 403);
  const next = await POST(request(issueToken("other", "hash")));
  assert.equal(next.status, 200);
  assert.equal(await check((await next.json()).sip.ticket), 204);
  eligible = ["pilot"];
  process.env.NEXTAUTH_URL = "http://pilot.example";
  assert.equal((await POST(request(token))).status, 503);
  delete process.env.INTERCOM_MOBILE_PASSWORD;
  assert.equal((await POST(request(token))).status, 503);
});
