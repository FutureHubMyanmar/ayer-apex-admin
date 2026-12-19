import assert from "node:assert/strict";
import { test } from "node:test";
import { prisma } from "../src/lib/prisma";
import { GET, POST } from "../src/app/api/mobile/controls/route";
import { issueToken } from "../src/lib/server/mobile-auth";
import { deviceUpdateSchema, executeMatterCommand, updateAquaraDevice } from "../src/lib/server/aquara/matter-service";
import { matterAdapter } from "../src/lib/server/aquara/matter-adapter";

// Run only in a disposable schema with a stub controller.
const schema = new URL(process.env.DATABASE_URL || "postgresql://localhost/test").searchParams.get("schema");
test("mobile visibility controls commands, layout and AC presets independently of admin access", {
  skip: !schema?.startsWith("aqara_visibility_test_"),
}, async t => {
  t.after(() => prisma.$disconnect());
  const send = t.mock.method(matterAdapter, "setOnOff", async () => ({ reportedState: true }));
  const unit = await prisma.unit.create({ data: { code: "test", unitNumber: "1" } });
  const resident = await prisma.resident.create({ data: {
    code: "test", name: "Test", unitId: unit.id, appPassword: "fixture",
  } });
  const hub = await prisma.aquaraHub.create({ data: {
    name: "Test", code: "test", status: "Active", nodeId: "test", commissionedAt: new Date(),
  } });
  const base = { hubId: hub.id, condoUnitId: unit.id, mobileRoom: "Bedroom", available: true, supportsOnOff: true };
  const scene = await prisma.aquaraDevice.create({ data: {
    ...base, code: "scene", name: "Cool", sourceName: "Cool", icon: "scene", endpointId: 1, mobileGroup: "AC",
  } });
  const lamp = await prisma.aquaraDevice.create({ data: {
    ...base, code: "lamp", name: "Lamp", sourceName: "Lamp", endpointId: 2,
  } });
  const ac = await prisma.aquaraDevice.create({ data: {
    ...base, code: "ac", name: "AC", sourceName: "AC", endpointId: 3, cooling16SceneId: scene.id,
    supportsOnOff: false, cooling: { canSetMode: true },
  } });
  const headers = { Authorization: "Bearer " + issueToken(resident.id, resident.appPassword!) };
  const url = "http://localhost/api/mobile/controls";
  const list = async (params = "") => {
    const response = await GET(new Request(url + params, { headers }));
    assert.equal(response.status, 200);
    const data = await response.json();
    return data.controllers ?? data.items;
  };
  const toggle = (id: string, showOnMobile: boolean) =>
    updateAquaraDevice(prisma, hub.id, id, deviceUpdateSchema.parse({ showOnMobile }));
  const [initial] = await list();
  assert.equal(initial.devices.length, 3);
  assert.equal(initial.devices[2].cooling16Preset.deviceId, scene.id);
  assert.ok(!("showOnMobile" in initial.devices[0]));
  for (const device of [lamp, scene]) {
    const saved = await toggle(device.id, false);
    assert.equal(saved.status, "Active");
    assert.equal(saved.condoUnitId, unit.id);
    const command = { deviceId: device.id, on: true };
    const response = await POST(new Request(url, { method: "POST", headers, body: JSON.stringify(command) }));
    assert.equal(response.status, 403);
    assert.equal((await executeMatterCommand(prisma, command, { userId: "admin" })).result, "succeeded");
  }
  assert.equal(send.mock.callCount(), 2);
  for (const params of ["", "?limit=5", "?hubId=" + hub.id]) {
    const [visible] = await list(params);
    assert.deepEqual(visible.devices.map((d: { id: string }) => d.id), [ac.id]);
    assert.equal(visible.devices[0].cooling16Preset, null);
    assert.deepEqual(visible.groups, []);
    assert.ok(!JSON.stringify(visible).includes(scene.id) && !JSON.stringify(visible).includes(lamp.id));
  }
  await toggle(ac.id, false);
  assert.deepEqual(await list(), []);
  await toggle(scene.id, true);
  assert.equal((await list())[0].devices[0].id, scene.id);
  const result = await executeMatterCommand(prisma, { deviceId: scene.id, on: true }, { residentId: resident.id, unitId: unit.id });
  assert.equal(result.result, "succeeded");
});
