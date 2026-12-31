import assert from "node:assert/strict";
import { test } from "node:test";
import type { PrismaClient } from "@prisma/client";
import type { MatterAdapter } from "../src/lib/server/aquara/matter-adapter";
import { assignMobileGroup, editMobileLayout, forgetHubSchema, hubUpdateData, hubUpdateSchema, mobileGroupSchema, mobileLayoutEditSchema, pairHub, unpairHub } from "../src/lib/server/aquara/matter-service";
import { confirmSwitchState, matterCoolingRequest, matterOnOffRequest } from "../src/lib/server/aquara/matter-command";
import { matterCoolingView, matterEndpoints } from "../src/lib/server/aquara/matter-inventory";
import { parseMatterSetupCode } from "../src/lib/server/aquara/matter-setup-code";
import { mobileControlLayout, mobileControlType, mobileDeviceName } from "../src/lib/aquara-contracts";
import { reconnectHub, startMatterReconnectWorker } from "../src/lib/server/aquara/matter-reconnect";

test("server startup schedules checks for existing enabled pairings without a page request", async () => {
  const runtime = globalThis as typeof globalThis & { matterReconnectTimer?: NodeJS.Timeout };
  let calls = 0;
  const db = { aquaraHub: { findMany: async ({ where }: { where: unknown }) => {
    calls++;
    assert.deepEqual(where, { status: "Active", nodeId: { not: null }, commissionedAt: { not: null } });
    return [];
  } } } as unknown as PrismaClient;
  try {
    startMatterReconnectWorker(db);
    startMatterReconnectWorker(db);
    assert.equal(calls, 1);
    assert.ok(runtime.matterReconnectTimer);
  } finally {
    clearInterval(runtime.matterReconnectTimer);
    delete runtime.matterReconnectTimer;
  }
});

test("offline, partial inventory and recovery keep room assignments and send no commands", async () => {
  const hub = { id: "m3", nodeId: "101", commissionedAt: new Date(0) };
  const assigned = { id: "tv", sourceName: "Remote", mobileRoom: "Bedroom", condoUnitId: "101",
    uniqueId: "abc", endpointId: 4, available: true, reportedState: false, cooling: null, updatedAt: new Date(0) };
  const devices = {
    findMany: async () => [assigned],
    updateMany: async ({ data }: { data: Record<string, unknown> }) => Object.assign(assigned, data),
  };
  const tx = { $queryRaw: async () => [], aquaraDevice: devices,
    aquaraHub: { findFirst: async () => hub, update: async () => hub } };
  const db = { aquaraDevice: devices, $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx) } as unknown as PrismaClient;
  assert.equal(await reconnectHub(db, hub, { endpoints: async () => { throw new Error("timeout"); } }), false);
  assert.equal(assigned.available, false);
  await reconnectHub(db, hub, { endpoints: async () => [] });
  const remote = { endpointId: 4, name: "Remote", available: true, supportsOnOff: true, reportedState: true };
  await reconnectHub(db, hub, { endpoints: async () => [{ ...remote, uniqueId: "replacement" }] });
  assert.equal(assigned.available, false);
  await reconnectHub(db, hub, { endpoints: async nodeId => {
    assert.equal(nodeId, hub.nodeId);
    return [{ ...remote, uniqueId: "abc" }];
  } });
  assert.equal(assigned.available, true);
  assert.equal(assigned.reportedState, true);
  assert.equal(assigned.condoUnitId, "101");
  assert.equal(assigned.mobileRoom, "Bedroom");
  assert.equal(assigned.sourceName, "Remote");
});

test("Switch confirmation waits for delayed reports and stops on a match", async () => {
  for (const desired of [true, false]) {
    let reads = 0;
    assert.equal(await confirmSwitchState(desired, async () => ++reads === 1 ? !desired : desired, true), desired);
    assert.equal(reads, 2);
  }
});

test("Switch confirmation never assumes success on missing or mismatched reports", async () => {
  let reads = 0;
  assert.equal(await confirmSwitchState(true, async () => ++reads === 1 ? false : null, true), false);
  assert.equal(reads, 4);
  assert.equal(await confirmSwitchState(false, async () => { throw new Error("offline"); }, false), null);
});

test("Mobile groups preserve button order, IDs and types and skip ungrouped controls", () => {
  const buttons = ["Menu", "volup", "voldown", "power", "Z1pr"].map((name, i) => ({
    id: String(i), name, controlType: "scene", mobileGroup: "TV",
  }));
  const layout = mobileControlLayout([...buttons, { ...buttons[0], id: "6", mobileGroup: null },
    { id: "7", name: "Lamp", mobileGroup: "Lights", controlType: "on-off" }]);
  assert.deepEqual(layout.groups, [
    { name: "TV", buttons: buttons.map(b => ({ deviceId: b.id, name: b.name, controlType: "scene" })) },
    { name: "Lights", buttons: [{ deviceId: "7", name: "Lamp", controlType: "on-off" }] },
  ]);
  assert.deepEqual(layout.rooms, [{ name: null, buttons: [], groups: layout.groups }]);
  assert.deepEqual(mobileControlLayout([]), { rooms: [], groups: [] });
});

test("Room buttons work alone or beside groups without duplicating controls", () => {
  const lamp = { id: "lamp", name: "Lamp", mobileRoom: "Meeting Room", mobileGroup: null, controlType: "on-off" };
  const layout = mobileControlLayout([lamp, { ...lamp, id: "menu", mobileGroup: "TV", controlType: "scene" },
    { ...lamp, id: "ac", mobileRoom: "Bedroom", controlType: "cooling" }, { ...lamp, id: "other", mobileRoom: null }]);
  assert.deepEqual(layout.rooms.map(r => r.buttons.map(b => b.deviceId)), [["lamp"], ["ac"]]);
  assert.deepEqual(layout.rooms[1].groups, []);
  assert.deepEqual(layout.groups.flatMap(g => g.buttons.map(b => b.deviceId)), ["menu"]);
});

test("Room groups isolate TVs and keep cooling controls under Aircon", () => {
  const tv = { id: "1", name: "Menu", mobileRoom: "Meeting Room", mobileGroup: "TV", controlType: "scene" };
  const layout = mobileControlLayout([tv, { ...tv, id: "2", mobileRoom: "Living Room" },
    { ...tv, id: "3", mobileGroup: "Aircon", name: "AC", controlType: "cooling" }]);
  assert.deepEqual(layout.rooms, [
    { name: "Meeting Room", buttons: [], groups: [
      { name: "TV", buttons: [{ deviceId: "1", name: "Menu", controlType: "scene" }] },
      { name: "Aircon", buttons: [{ deviceId: "3", name: "AC", controlType: "cooling" }] },
    ] },
    { name: "Living Room", buttons: [], groups: [{ name: "TV", buttons: [{ deviceId: "2", name: "Menu", controlType: "scene" }] }] },
  ]);
  assert.deepEqual(layout.groups.map(g => g.name), ["Meeting Room / TV", "Meeting Room / Aircon", "Living Room / TV"]);
});

test("Room and group edits respect scope, preserve endpoints and reject collisions or stale counts", async () => {
  const room = { room: "Meeting Room", group: null, count: 2, newName: "Office" };
  assert.equal(mobileLayoutEditSchema.safeParse({ ...room, room: null }).success, false);
  let write: unknown;
  let conflicts = 0;
  const db = {
    $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
    $queryRaw: async () => [],
    aquaraDevice: { count: async () => conflicts, updateMany: async (args: unknown) => { write = args; return { count: 2 }; } },
  } as unknown as PrismaClient;
  const where = { hubId: "hub", sourceName: { not: null }, status: { not: "Hidden" }, mobileRoom: room.room };
  await editMobileLayout(db, "hub", room);
  assert.deepEqual(write, { where, data: { mobileRoom: "Office" } });
  await editMobileLayout(db, "hub", { ...room, newName: null });
  assert.deepEqual(write, { where, data: { mobileRoom: null, mobileGroup: null } });
  for (const newName of ["TV 2", null]) {
    await editMobileLayout(db, "hub", { ...room, group: "TV", newName });
    assert.deepEqual(write, { where: { ...where, mobileGroup: "TV" }, data: { mobileGroup: newName } });
  }
  await assert.rejects(editMobileLayout(db, "hub", { ...room, count: 1 }), { status: 409 });
  conflicts = 1;
  await assert.rejects(editMobileLayout(db, "hub", room), { status: 409 });
});

test("Group writes only affect selected visible devices of this hub and reject stale selections", async () => {
  const input = mobileGroupSchema.parse({ mobileGroup: " TV ", deviceIds: ["a", "a", "b"] });
  assert.equal(mobileGroupSchema.safeParse({ ...input, mobileGroup: " " }).success, false);
  assert.equal(mobileGroupSchema.safeParse({ ...input, deviceIds: [] }).success, false);
  let count = 2;
  let write: unknown;
  const db = {
    $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
    $queryRaw: async () => [],
    aquaraDevice: { updateMany: async (args: unknown) => { write = args; return { count }; } },
  } as unknown as PrismaClient;
  const where = { hubId: "hub", id: { in: ["a", "b"] }, sourceName: { not: null }, status: { not: "Hidden" } };
  await assignMobileGroup(db, "hub", input);
  assert.deepEqual(write, { where, data: { mobileGroup: "TV" } });
  await assignMobileGroup(db, "hub", mobileGroupSchema.parse({ ...input, mobileRoom: "Meeting Room", mobileGroup: null }));
  assert.deepEqual(write, { where, data: { mobileGroup: null, mobileRoom: "Meeting Room" } });
  await assignMobileGroup(db, "hub", mobileGroupSchema.parse({ ...input, mobileRoom: " Meeting Room " }));
  assert.deepEqual(write, { where, data: { mobileGroup: "TV", mobileRoom: "Meeting Room" } });
  await assignMobileGroup(db, "hub", mobileGroupSchema.parse({ ...input, mobileGroup: null }));
  assert.deepEqual(write, { where, data: { mobileGroup: null } });
  await assignMobileGroup(db, "hub", mobileGroupSchema.parse({ ...input, mobileGroup: null, mobileRoom: null }));
  assert.deepEqual(write, { where, data: { mobileGroup: null, mobileRoom: null } });
  count = 1;
  await assert.rejects(assignMobileGroup(db, "hub", input), { status: 409 });
});

test("Edit Hub can assign existing visible, unassigned controls even when the default room is unchanged", () => {
  const room = { condoUnitId: "unit" };
  assert.deepEqual(hubUpdateData(hubUpdateSchema.parse({ ...room, assignUnassigned: true })), {
    ...room, devices: { updateMany: {
      where: { sourceName: { not: null }, status: { not: "Hidden" }, condoUnitId: null },
      data: room,
    } },
  });
  assert.deepEqual(hubUpdateData(room), room);
  assert.deepEqual(hubUpdateData({ ...room, assignUnassigned: false }), room);
  assert.equal(hubUpdateSchema.safeParse({ condoUnitId: null, assignUnassigned: true }).success, false);
});

function resetHubFixture() {
  const hub = { id: "hub", code: "HUB-01", status: "Active", nodeId: "123", commissionedAt: new Date(), condoUnitId: "unit" };
  const confirmation = { confirmationCode: hub.code, commissionedAt: hub.commissionedAt.toISOString() };
  const calls: string[] = [];
  const db = {
    $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
    $queryRaw: async () => [],
    $executeRaw: async () => calls.push("history"),
    aquaraHub: {
      findUnique: async () => ({ ...hub }), findUniqueOrThrow: async () => ({ ...hub }),
      findFirst: async () => ({ ...hub }),
      count: async () => 1,
      update: async ({ data }: { data: object }) => Object.assign(hub, data),
    },
    aquaraCommandLog: { updateMany: async () => ({}), count: async () => 0 },
    aquaraDevice: { deleteMany: async () => calls.push("devices"), updateMany: async () => ({}) },
  };
  const adapter: MatterAdapter = {
    forget: async id => { calls.push("forget:" + id); },
    unpair: async id => { calls.push("unpair:" + id); },
    pair: async id => { calls.push("pair:" + id); },
    endpoints: async () => [],
    paired: async () => { throw new Error("Unexpected probe"); },
    setOnOff: async () => { throw new Error("Unexpected command"); },
  };
  return { db: db as unknown as PrismaClient, hub, confirmation, adapter, calls };
}

test("Forget Hub clears only local pairing and permits pairing the same hub again", async () => {
  const { db, hub, confirmation, adapter, calls } = resetHubFixture();
  await unpairHub(db, hub.id, adapter, confirmation);
  assert.deepEqual(calls, ["forget:123", "history", "devices"]);
  assert.equal(hub.status, "Unpaired");
  assert.equal(hub.nodeId, null);
  assert.equal(hub.commissionedAt, null);
  assert.equal(hub.condoUnitId, null);
  const paired = await pairHub(db, hub.id, "test", adapter);
  assert.equal(paired.id, "hub");
  assert.equal(paired.status, "Active");
  assert.notEqual(paired.nodeId, "123");
  assert.equal(calls[3], "pair:" + paired.nodeId);
});

test("Forget Hub rejects missing, incorrect or stale confirmation and pending commands", async () => {
  const { db, hub, confirmation, adapter, calls } = resetHubFixture();
  assert.equal(forgetHubSchema.safeParse({}).success, false);
  await assert.rejects(unpairHub(db, hub.id, adapter, { ...confirmation, confirmationCode: "other" }), { status: 409 });
  await assert.rejects(unpairHub(db, hub.id, adapter, { ...confirmation, commissionedAt: null }), { status: 409 });
  Object.assign(db.aquaraCommandLog, { count: async () => 1 });
  await assert.rejects(unpairHub(db, hub.id, adapter, confirmation), { status: 409 });
  assert.deepEqual(calls, []);
  assert.equal(hub.status, "Active");
});

test("Normal Unpair still decommissions the remote hub", async () => {
  const { db, hub, adapter, calls } = resetHubFixture();
  await unpairHub(db, hub.id, adapter);
  assert.deepEqual(calls, ["unpair:123", "history", "devices"]);
});

test("Mobile uses the rename until it is cleared", () => {
  assert.equal(mobileDeviceName(" Bedroom ", "Channel 2"), "Bedroom");
  assert.equal(mobileDeviceName("  ", "Channel 2"), "Channel 2");
  assert.equal(mobileDeviceName("Channel 2", "Channel 2"), "Channel 2");
});

test("Mobile keeps assigned offline controls visible and excludes read-only endpoints", () => {
  const device = { icon: "lightbulb", available: true, supportsOnOff: false, cooling: null };
  assert.equal(mobileControlType(device), null);
  assert.equal(mobileControlType({ ...device, supportsOnOff: true, available: false }), "on-off");
  assert.equal(mobileControlType({ ...device, supportsOnOff: true }), "on-off");
  assert.equal(mobileControlType({ ...device, icon: "scene" }), null);
  assert.equal(mobileControlType({ ...device, icon: "scene", supportsOnOff: true }), "scene");
  assert.equal(mobileControlType({ ...device, cooling: { canSetMode: false, setpoint: null } }), null);
  assert.equal(mobileControlType({ ...device, cooling: { canSetMode: true } }), "cooling");
  assert.equal(mobileControlType({ ...device, cooling: { setpoint: { celsius: 20 } } }), "cooling");
});

test("On/Off commands serialize with the real SDK without a void-payload validation error", async () => {
  for (const on of [true, false]) {
    const request = await matterOnOffRequest(4, on);
    assert.equal(request.suppressResponse, false);
    assert.equal(request.invokeRequests.length, 1);
    assert.deepEqual(request.invokeRequests[0].commandPath, { clusterId: 6, commandId: on ? 1 : 0, endpointId: 4 });
    const { TlvInvokeRequest } = await import("@matter/types");
    const decoded = TlvInvokeRequest.decode(TlvInvokeRequest.encode(request));
    assert.deepEqual(decoded.invokeRequests?.[0].commandPath, request.invokeRequests[0].commandPath);
  }
});

test("Matter manual code selects its short discriminator without optional product identifiers", async () => {
  assert.deepEqual(await parseMatterSetupCode("3497-011-2332"), { passcode: 20202021, identifier: { shortDiscriminator: 15 } });
  await assert.rejects(parseMatterSetupCode("123-45-678"), { status: 400 });
});

test("cooling uses the thermostat attribute writes and represents temperatures in centidegrees", async () => {
  const { TlvInt16, TlvUInt8 } = await import("@matter/types");
  const [cool] = (await matterCoolingRequest(3, { mode: "cool" })).writeRequests;
  assert.deepEqual(cool.path, { endpointId: 3, clusterId: 0x0201, attributeId: 0x001c });
  assert.equal(TlvUInt8.decodeTlv(cool.data!), 3);
  const [setpoint] = (await matterCoolingRequest(3, { setpointCelsius: 24.5 })).writeRequests;
  assert.deepEqual(setpoint.path, { endpointId: 3, clusterId: 0x0201, attributeId: 0x0011 });
  assert.equal(TlvInt16.decodeTlv(setpoint.data!), 2450);
});

test("inventory follows fresh bridge descriptors and keeps composed channels under their reported accessory", () => {
  const descriptor = (deviceType: number, servers: number[], parts: number[] = []) =>
    new Map<number, unknown>([[0, [{ deviceType, revision: 1 }]], [1, servers], [3, parts]]);
  const info = (name: string) => new Map<number, unknown>([[5, name], [0x11, true]]);
  const inventory = new Map([
    [0, new Map([[0x1d, descriptor(0x16, [], [1])]])],
    [1, new Map([[0x1d, descriptor(0x0e, [], [3, 6, 9, 13])]])],
    [3, new Map([[0x1d, descriptor(0x301, [0x39, 0x201])], [0x39, info("Air Conditioner")], [0x201, new Map([[0x1b, 0], [0x1c, 3]])]])],
    [6, new Map([[0x1d, descriptor(0x13, [0x39], [9])], [0x39, info("H1 Pro")]])],
    [9, new Map([[0x1d, descriptor(0x0100, [6])], [6, new Map([[0, true]])]])],
    [12, new Map([[0x1d, descriptor(0x010a, [0x39, 6])], [0x39, info("Old scene")]])],
    [13, new Map([[0x1d, descriptor(0x010a, [0x39, 6])], [0x39, info("Chigo Cool")]])],
  ]);
  assert.deepEqual(matterEndpoints(inventory).map(({ endpointId, name, parentEndpointId }) => [endpointId, name, parentEndpointId]), [
    [3, "Air Conditioner", undefined], [6, "H1 Pro", undefined], [9, "H1 Pro · Channel 1", 6], [13, "Chigo Cool", undefined],
  ]);
  inventory.delete(13);
  assert.throws(() => matterEndpoints(inventory), { status: 502 });
});

test("cooling mode can be supported independently of setpoint; missing bounds are not invented", () => {
  const modeOnly = new Map([[0x1b, 0], [0x1c, 0]]);
  assert.deepEqual(matterCoolingView(modeOnly), { mode: "off", canSetMode: true, setpoint: null, roomCelsius: null });
  assert.deepEqual(matterCoolingView(new Map([...modeOnly, [0x11, 2600], [0x17, 2100]]))?.setpoint,
    { celsius: 26, minimum: 21, maximum: null });
  assert.equal(matterCoolingView(new Map([[0x1b, 2], [0x1c, 0]])), null);
});

test("Matter QR code uses its long discriminator even without product/vendor IDs", async () => {
  const { QrPairingCodeCodec } = await import("@matter/types/schema");
  const qr = QrPairingCodeCodec.encode([{ version: 0, flowType: 0, discoveryCapabilities: 4, discriminator: 3840, passcode: 20202021 }]);
  assert.deepEqual(await parseMatterSetupCode(qr), { passcode: 20202021, identifier: { longDiscriminator: 3840 } });
});
