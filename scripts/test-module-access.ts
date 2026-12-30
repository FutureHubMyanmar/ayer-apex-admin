import test from "node:test";
import assert from "node:assert/strict";
import type { Session } from "next-auth";
import { PERMISSIONS } from "../src/lib/client/fields/admin";
import { assertCan } from "../src/lib/server/crud";
import { resources } from "../src/lib/server/resources";
import { requireModulePage } from "../src/lib/server/module-page-access";
import { requireModuleSession } from "../src/lib/server/session";
import { GET as settingsRead, PUT as settingsWrite } from "../src/app/api/settings/[key]/route";
import { GET as resourceRead } from "../src/app/api/resources/[resource]/route";
import { GET as reportsRead } from "../src/app/api/reports/[type]/route";
import { GET as propertyRead } from "../src/app/api/dashboard/property/route";
import { GET as billingRead } from "../src/app/api/dashboard/billing/route";

test("module pages, API handlers and registered resources enforce current role permissions", async t => {
  const user = { id: "test", role: "Admin", active: true, permissions: [] as string[] };
  const session: Session = { user, expires: "" };
  const auth = require("next-auth/next");
  t.mock.method(auth, "getServerSession", async () => session);
  for (const permission of PERMISSIONS) {
    user.permissions = [permission];
    await requireModulePage(permission);
    assert.equal(await requireModuleSession(permission), session);
    user.permissions = [];
    await assert.rejects(requireModulePage(permission), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
    await assert.rejects(requireModuleSession(permission), { status: 403 });
  }
  for (const [name, resource] of Object.entries(resources)) {
    assert.ok(PERMISSIONS.includes(resource.permission ?? ""), name);
    assert.throws(() => assertCan(resource, session, "read"), { status: 403 });
  }
  const request = new Request("http://localhost/api/settings/company-profile");
  const context = { params: Promise.resolve({ key: "company-profile" }) };
  assert.equal((await settingsRead(request, context)).status, 403);
  assert.equal((await settingsWrite(request, context)).status, 403);
  for (const resource of ["buildings", "residents", "payments", "technicians", "parking-slots",
    "visitors", "gym-bookings", "announcements", "staff", "documents", "payment-types", "users"]) {
    const result = await resourceRead(request, { params: Promise.resolve({ resource }) });
    assert.equal(result.status, 403, resource);
  }
  assert.equal((await reportsRead(request, { params: Promise.resolve({ type: "payment" }) })).status, 403);
  assert.equal((await propertyRead(request)).status, 403);
  assert.equal((await billingRead(request)).status, 403);
  user.permissions = ["settings"];
  // An authorized writer reaches payload validation without touching the database.
  const invalid = new Request(request.url, {
    method: "PUT", body: JSON.stringify({ primaryColor: "invalid" }),
  });
  assert.equal((await settingsWrite(invalid, context)).status, 400);
  user.active = false;
  assert.equal((await settingsRead(request, context)).status, 401);
});
