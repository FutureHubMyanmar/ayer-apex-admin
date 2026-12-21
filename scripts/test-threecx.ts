import assert from "node:assert/strict";
import test from "node:test";
import { threeCxStatus } from "../src/lib/server/threecx-intercom";

test("3CX monitor keeps credentials and unrelated calls out of the dashboard", async t => {
  const original = process.env;
  process.env = {...original};
  t.after(() => { process.env = original; });
  for (const key of Object.keys(process.env)) if (key.startsWith("INTERCOM_3CX_")) delete process.env[key];
  process.env.INTERCOM_3CX_BROWSER_ENABLED = "1";
  assert.deepEqual(await threeCxStatus(), {browser:true,state:"disabled"});
  Object.assign(process.env, {
    INTERCOM_3CX_ORIGIN:"https://pbx.example.test",
    INTERCOM_3CX_CLIENT_ID:"pilot", INTERCOM_3CX_CLIENT_SECRET:"example-secret",
    INTERCOM_3CX_GATE_EXTENSION:"6100", INTERCOM_3CX_RECEIVER_EXTENSION:"6200",
    INTERCOM_3CX_BROWSER_EXTENSION:"6200",
  });
  assert.equal((await threeCxStatus()).state, "invalid");
  process.env.INTERCOM_3CX_BROWSER_EXTENSION = "6250";
  let tokens = 0;
  let status = "Ringing";
  t.mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
    assert.equal(url.origin, "https://pbx.example.test");
    assert.equal(options.redirect, "error");
    if (url.pathname === "/connect/token") {
      tokens++;
      return Response.json({access_token:"example-token",expires_in:60});
    }
    assert.equal(new Headers(options.headers).get("Authorization"), "Bearer example-token");
    if (url.pathname === "/callcontrol/6200/participants") {
      return Response.json([{party_dn:"9999",status:"Connected"}]);
    }
    assert.equal(url.pathname,"/callcontrol/6250/participants");
    return status ? Response.json([{party_dn:"6100",status}]) : new Response(null,{status:401});
  });
  for (const phase of ["Ringing","Connected","","Ringing"]) {
    status = phase;
    assert.deepEqual(await threeCxStatus(), {
      browser:true,state:"monitoring",phone:"Idle",pc:phase || "Unavailable",
    });
  }
  assert.equal(tokens,2);
});
