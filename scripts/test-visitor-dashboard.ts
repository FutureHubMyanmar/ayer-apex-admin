import assert from "node:assert/strict";
import { test } from "node:test";
import { activeVisitorPassWhere, expiredVisitorPassWhere } from "../src/lib/visitor-dashboard";

test("active pass counts follow Myanmar calendar-day boundaries", () => {
  const beforeMidnight = activeVisitorPassWhere(new Date("2026-12-10T17:29:59Z"));
  assert.deepEqual(beforeMidnight, {
    status: "Active",
    validFrom: { lt: new Date("2026-12-10T17:30:00Z") },
    validTo: { gte: new Date("2026-12-09T17:30:00Z") },
  });
  const afterMidnight = activeVisitorPassWhere(new Date("2026-12-10T17:30:00Z"));
  assert.deepEqual(afterMidnight, {
    status: "Active",
    validFrom: { lt: new Date("2026-12-11T17:30:00Z") },
    validTo: { gte: new Date("2026-12-10T17:30:00Z") },
  });
});

test("expired pass counts include stored expiry and Myanmar calendar-day expiry", () => {
  assert.deepEqual(expiredVisitorPassWhere(new Date("2026-12-10T17:29:59Z")), {
    OR: [{ status: "Expired" }, { status: "Active", validTo: { lt: new Date("2026-12-09T17:30:00Z") } }],
  });
  assert.deepEqual(expiredVisitorPassWhere(new Date("2026-12-10T17:30:00Z")), {
    OR: [{ status: "Expired" }, { status: "Active", validTo: { lt: new Date("2026-12-10T17:30:00Z") } }],
  });
});
