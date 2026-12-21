import assert from "node:assert/strict";
import test from "node:test";
import { defaultMeterSettings, measuredPower, meterChannels, meterReading, meterSettings } from "../src/lib/electricity-meter";
import { switchStates, type SwitchChannel } from "../src/lib/server/aquara/matter-inventory";

test("Three illuminated T2 bulbs add no load when Z1 Pro channels are off", () => {
  const device = (endpointId: number, sourceName: string, parentEndpointId: number | null = null) => ({
    endpointId, sourceName, parentEndpointId, status: "Active", supportsOnOff: true, uniqueId: null,
  });
  const model = "Aqara Smart Wall Switch Z1 Pro";
  const devices = [
    device(20, model), device(21, model + " · Channel 1", 20),
    device(22, "Channel 2", 20), device(23, model + " · Channel 3", 20),
    ...[45, 63, 81].map(id => device(id, "Aqara LED Bulb T2")),
    device(17, "Doorbell ring"), device(60, "Curtain Close"),
    { ...device(24, model + " · Channel 4", 20), status: "Inactive" },
  ];
  const channels = meterChannels(devices);
  assert.deepEqual(channels.map(d => d.endpointId), [21, 22, 23]);
  for (const active of [0, 1, 2, 3, 2, 1, 0]) {
    const values = new Map(devices.map(({ endpointId: id }) =>
      [id, new Map([[6, new Map([[0, id <= 20 + active || id > 23]])]])]));
    const reading = meterReading(switchStates(values, channels), { wattsPerSwitch: 20, pricePerWatt: 400 });
    assert.equal(reading.watts, active * 20);
    assert.equal(reading.amountKyat, active * 8000);
  }
});

test("Live meter counts individual Aqara rockers and checks endpoint identity and reachability", () => {
  const channels: SwitchChannel[] = [
    { endpointId: 10, parentEndpointId: null, uniqueId: null },
    { endpointId: 11, parentEndpointId: 10, uniqueId: "left" },
    { endpointId: 12, parentEndpointId: 10, uniqueId: null },
  ];
  const values = new Map<number, Map<number, Map<number, unknown>>>();
  values.set(10, new Map([[6, new Map([[0, true]])]]));
  values.set(11, new Map([[0x39, new Map<number, unknown>([[0x12, "left"]])], [6, new Map([[0, true]])]]));
  values.set(12, new Map([[6, new Map([[0, false]])]]));
  const live = () => meterReading(switchStates(values, channels), defaultMeterSettings);
  assert.equal(live().watts, 20);
  values.get(12)!.get(6)!.set(0, true);
  assert.equal(live().watts, 40);
  assert.equal(live().amountKyat, 10);
  values.get(11)!.get(6)!.set(0, false);
  values.get(12)!.get(6)!.set(0, false);
  assert.equal(live().amountKyat, 0);
  values.get(10)!.set(0x39, new Map([[0x11, false]]));
  assert.equal(live().watts, null);
  values.get(10)!.delete(0x39);
  values.get(11)!.get(0x39)!.set(0x12, "replaced");
  assert.equal(live().watts, null);
});

test("Meter readings preserve true zero, signed milliwatts and missing data", () => {
  assert.equal(measuredPower([]).watts, null);
  assert.equal(measuredPower([null, 1500]).watts, null);
  assert.equal(measuredPower([0]).watts, 0);
  assert.equal(measuredPower([12000, 300]).watts, 12.3);
  assert.equal(measuredPower([-500]).watts, -0.5);
});

test("Z1 Pro switches increase and decrease both gauges", () => {
  for (const count of [0, 1, 2, 3, 2, 1, 0]) {
    const reading = meterReading([count >= 1, count >= 2, count >= 3], defaultMeterSettings);
    assert.equal(reading.watts, count * 20);
    assert.equal(reading.amountKyat, count * 5);
  }
});

test("missing reports are distinct from all off", () => {
  for (const states of [[], [true, null], [null]]) {
    const reading = meterReading(states, defaultMeterSettings);
    assert.equal(reading.watts, null);
    assert.equal(reading.amountKyat, null);
  }
});

test("master settings change both estimates and reject invalid inputs", () => {
  const settings = meterSettings.parse({ wattsPerSwitch: 35, pricePerWatt: 0.3 });
  const reading = meterReading([true, false, true], settings);
  assert.equal(reading.watts, 70);
  assert.equal(reading.amountKyat, 21);
  assert.throws(() => meterSettings.parse({ ...settings, wattsPerSwitch: 0 }));
  assert.throws(() => meterSettings.parse({ ...settings, pricePerWatt: -1 }));
});

test("legacy rates convert once to Kyat per watt", () => {
  const settings = meterSettings.parse({ wattsPerSwitch: 20, pricePerKwh: 250 });
  assert.deepEqual(settings, defaultMeterSettings);
  assert.deepEqual(meterSettings.parse(settings), settings);
  assert.equal(meterReading([true], { wattsPerSwitch: 1, pricePerWatt: 0.25 }).amountKyat, 0.25);
});
