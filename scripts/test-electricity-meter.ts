import assert from "node:assert/strict";
import test from "node:test";
import { defaultMeterSettings, measuredPower, meterReading, meterSettings } from "../src/lib/electricity-meter";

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
