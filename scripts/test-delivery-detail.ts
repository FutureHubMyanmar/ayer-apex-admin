import assert from "node:assert/strict";
import test from "node:test";
import { deliveryTimeline } from "../src/lib/admin-ui/delivery-detail";

test("timeline uses recorded times in chronological order and ignores missing fields", () => {
  assert.deepEqual(deliveryTimeline({ status: "Delivered", arrival: "-", departure: "-", _raw: {} }), []);
  assert.deepEqual(deliveryTimeline({
    _raw: {
      arrival: "2026-12-12T10:00:00+06:30",
      createdAt: "2026-12-12T11:00:00+06:30",
      departure: "2026-12-12T12:00:00+06:30",
    },
  }).map((event) => event.kind), ["arrival", "created", "departure"]);
  assert.deepEqual(deliveryTimeline({ arrival: "2026-12-12 10:00 AM", departure: "-" }).map((event) => event.kind), ["arrival"]);
});
