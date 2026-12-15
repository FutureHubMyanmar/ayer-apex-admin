import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { GET } from "../src/app/api/mobile/intercom/route";
import { prisma } from "../src/lib/prisma";
import { readIntercomStation } from "../src/lib/server/intercom-station";
import { issueToken } from "../src/lib/server/mobile-auth";

const config = { origin: "http://192.0.2.10", username: "tester", password: "fixture-secret" };
const path = "/ISAPI/VideoIntercom/callStatus?format=json";

test("reads the door station status using an authenticated Digest GET", async () => {
  const md5 = (value: string) => createHash("md5").update(value).digest("hex");
  let calls = 0;
  const result = await readIntercomStation(config, async (url, options) => {
    calls++;
    assert.equal(String(url), config.origin + path);
    assert.equal(options?.method ?? "GET", "GET");
    assert.equal(options?.redirect, "error");
    const headers = new Headers(options?.headers);
    if (calls === 1) {
      assert.equal(headers.has("Authorization"), false);
      return new Response(null, { status: 401, headers: { "WWW-Authenticate":
        'Digest realm="Pilot station" , nonce="abc123", qop="auth,auth-int", algorithm=MD5, opaque="test,opaque"',
      } });
    }

    const header = headers.get("Authorization") ?? "";
    assert.match(header, /^Digest /);
    assert.ok(header.includes(`uri="${path}"`));
    assert.ok(header.includes('opaque="test,opaque"'));
    const cnonce = /cnonce="([a-f0-9]+)"/.exec(header)?.[1];
    assert.ok(cnonce);
    const credentials = md5(`${config.username}:Pilot station:${config.password}`);
    const response = md5(`${credentials}:abc123:00000001:${cnonce}:auth:${md5(`GET:${path}`)}`);
    assert.ok(header.includes(`response="${response}"`));
    return Response.json({ CallStatus: { status: "ring" } });
  });
  assert.equal(calls, 2);
  assert.equal(result, "ring");
});

test("unrecognized state and unsupported authentication do not create a ring", async () => {
  assert.equal(await readIntercomStation(config, async () => Response.json({ CallStatus: { status: "unknown" } })), "unreachable");
  let calls = 0;
  const unauthorized = await readIntercomStation(config, async () => {
    calls++;
    return new Response(null, { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Fixture"' } });
  });
  assert.equal(unauthorized, "unreachable");
  assert.equal(calls, 1);
});

test("only the authenticated pilot unit can read the station through the mobile API", async t => {
  const settings = {
    NEXTAUTH_SECRET: "fixture-signing-key",
    INTERCOM_PILOT_UNIT_ID: "gate-unit",
    INTERCOM_STATION_ORIGIN: config.origin,
    INTERCOM_STATION_USERNAME: config.username,
    INTERCOM_STATION_PASSWORD: config.password,
  };
  const saved = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  Object.assign(process.env, settings);
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const findResident = prisma.resident.findUnique;
  prisma.resident.findUnique = (async ({ where }: { where: { id: string } }) => ({
    id: where.id, appPassword: "fixture-password-hash", status: "Active", unitId: where.id,
  })) as unknown as typeof findResident;
  t.after(() => { prisma.resident.findUnique = findResident; });
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({ CallStatus: { status: "ring" } }));
  const request = (unitId?: string) => new Request("http://localhost/api/mobile/intercom", {
    headers: unitId ? { Authorization: `Bearer ${issueToken(unitId, "fixture-password-hash")}` } : {},
  });

  assert.equal((await GET(request())).status, 401);
  assert.equal((await (await GET(request("another-unit"))).json()).stationStatus, undefined);
  assert.equal(fetchMock.mock.callCount(), 0);

  const [response, repeated] = await Promise.all([GET(request("gate-unit")), GET(request("gate-unit"))]);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), {
    available: false, liveVideo: false, twoWayAudio: false,
    reason: "Intercom service is not connected.", stationStatus: "ring",
  });
  assert.equal((await repeated.json()).stationStatus, "ring");
  assert.equal(fetchMock.mock.callCount(), 1);
});
