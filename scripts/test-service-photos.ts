import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../src/lib/prisma";
import { issueStaffToken, issueToken } from "../src/lib/server/mobile-auth";
import { getServicePhotoUrls } from "../src/lib/server/service-photos";
import { GET } from "../src/app/api/mobile/service-photos/[requestId]/[stage]/route";

test("service requests expose every work order photo and keep a link for older apps", async () => {
  const tasks = [{ id: "first", code: "WO-1" }, { id: "second", code: "WO-2" }];
  const flags = new Map([
    ["first", { id: "first", started: true, finished: true }],
    ["second", { id: "second", started: false, finished: true }],
  ]);
  const photos = await getServicePhotoUrls("request-1", tasks, flags);
  const base = "/api/mobile/service-photos/request-1";
  assert.deepEqual(photos.workPhotos, [
    { code: "WO-1", startPhoto: `${base}/start?taskId=first`, completionPhoto: `${base}/done?taskId=first` },
    { code: "WO-2", startPhoto: null, completionPhoto: `${base}/done?taskId=second` },
  ]);
  assert.equal(photos.startPhoto, photos.workPhotos[0].startPhoto);
  assert.equal(photos.completionPhoto, photos.workPhotos[1].completionPhoto);
});

test("a work order photo is served only to a manager or the resident of its request's unit", async (t) => {
  const previousSecret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "local-service-photo-test";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = previousSecret;
  });

  const password = "fixture-password-hash";
  const image = Buffer.from([255, 216, 255, 217]);
  function replace(target: object, method: string, implementation: unknown) {
    const previous = Reflect.get(target, method);
    Reflect.set(target, method, implementation);
    t.after(() => { Reflect.set(target, method, previous); });
  }

  replace(prisma.staff, "findUnique", async ({ where }: { where: { id: string } }) => ({
    status: "Active", mobilePassword: password,
    role: { status: "Active", name: where.id === "manager" ? "Manager" : "Servicer" },
  }));
  replace(prisma.resident, "findUnique", async ({ where }: { where: { id: string } }) => ({
    status: "Active", appPassword: password, unitId: where.id === "owner" ? "unit-1" : "unit-2",
  }));
  replace(prisma.maintenanceRequest, "findFirst", async ({ where }: { where: { id: string; unitId: string } }) =>
    where.id === "request-1" && where.unitId === "unit-1" ? { id: where.id } : null);
  const query = t.mock.fn(async (_sql: TemplateStringsArray, stage: string, task: string, request: string) =>
    stage === "done" && task === "task-1" && request === "request-1" ? [{ data: image }] : []);
  replace(prisma, "$queryRaw", query);

  function load(token?: string, requestId = "request-1") {
    return GET(new Request(`http://localhost/api/mobile/service-photos/${requestId}/done?taskId=task-1`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }), { params: Promise.resolve({ requestId, stage: "done" }) });
  }

  for (const token of [issueStaffToken("manager", password), issueToken("owner", password)]) {
    const response = await load(token);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Type"), "image/jpeg");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), image);
  }
  assert.equal((await load(issueToken("other-resident", password))).status, 404);
  assert.equal((await load(issueStaffToken("other-staff", password))).status, 403);
  assert.equal((await load()).status, 401);
  assert.equal(query.mock.callCount(), 2);
  assert.equal((await load(issueStaffToken("manager", password), "other-request")).status, 404);
});
