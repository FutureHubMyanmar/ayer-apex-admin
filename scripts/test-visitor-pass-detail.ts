import assert from "node:assert/strict";
import test from "node:test";
import { detailText, visitorPassOptionalDetails } from "../src/lib/admin-ui/visitor-pass-detail";
import { selectedValidityPreset, validityPresetEnd } from "../src/lib/admin-ui/visitor-pass-validity";

test("resource placeholders and absent optional values do not produce detail sections", () => {
  assert.equal(detailText(" - "), undefined);
  assert.equal(detailText("—"), undefined);
  assert.equal(detailText("  "), undefined);
  assert.deepEqual(visitorPassOptionalDetails({ _raw: { idVerified: false } }), {
    idVerified: false,
    guardNotes: undefined,
    remainingUses: undefined,
    totalUses: undefined,
    authorizedZones: [],
    auditId: undefined,
    createdAt: undefined,
    activityEvents: [],
  });
});

test("real optional values, including zero remaining uses, remain available", () => {
  const result = visitorPassOptionalDetails({
    remainingUses: 0,
    totalUses: 1,
    authorizedZones: [" Main Lobby ", { name: "Tower D" }, "", { name: "-" }],
    _raw: {
      idVerified: true,
      guardNotes: " Checked at gate ",
      createdAt: "2026-10-23T17:06:00+06:30",
      auditId: "REG-2",
    },
    activityEvents: [
      { title: "Checked In", occurredAt: "2026-10-23T17:12:00+06:30", description: "Gate 01" },
      { title: "Missing timestamp" },
    ],
  });
  assert.equal(result.idVerified, true);
  assert.equal(result.remainingUses, 0);
  assert.equal(result.totalUses, 1);
  assert.equal(result.guardNotes, "Checked at gate");
  assert.deepEqual(result.authorizedZones, ["Main Lobby", "Tower D"]);
  assert.equal(result.createdAt, "2026-10-23T17:06:00+06:30");
  assert.equal(result.auditId, "REG-2");
  assert.deepEqual(result.activityEvents, [
    { title: "Checked In", timestamp: "2026-10-23T17:12:00+06:30", description: "Gate 01", kind: undefined },
  ]);
});

test("invalid counts and non-boolean verification do not imply verified or usage data", () => {
  const result = visitorPassOptionalDetails({ idVerified: "true", remainingUses: -1, totalUses: 1.5 });
  assert.equal(result.idVerified, false);
  assert.equal(result.remainingUses, undefined);
  assert.equal(result.totalUses, undefined);
});

test("validity presets use inclusive calendar days across month and year boundaries", () => {
  const from = new Date(2026, 11, 31);
  const dateParts = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  assert.deepEqual(dateParts(validityPresetEnd(from, 0)), [2026, 12, 31]);
  assert.deepEqual(dateParts(validityPresetEnd(from, 2)), [2027, 1, 2]);
  assert.deepEqual(dateParts(validityPresetEnd(from, 6)), [2027, 1, 6]);
  assert.equal(selectedValidityPreset(from, validityPresetEnd(from, 2)), 2);
  assert.equal(selectedValidityPreset(from, new Date(2027, 0, 3)), undefined);
  assert.equal(selectedValidityPreset(from, null), undefined);
});
