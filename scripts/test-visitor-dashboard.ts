import assert from "node:assert/strict";
import { test } from "node:test";
import { activeVisitorPassWhere, expiredVisitorPassWhere } from "../src/lib/visitor-dashboard";

test("active pass counts include the recorded start and exclude the recorded end", () => {
  const now = new Date("2026-12-10T03:30:00Z");
  assert.deepEqual(activeVisitorPassWhere(now), { status: "Active", validFrom: { lte: now }, validTo: { gt: now } });
});

test("expired pass counts include explicit expiry and passes whose end time has passed", () => {
  const now = new Date("2026-12-10T03:30:00Z");
  assert.deepEqual(expiredVisitorPassWhere(now), {
    OR: [{ status: "Expired" }, { status: "Active", validTo: { lte: now } }],
  });
});
