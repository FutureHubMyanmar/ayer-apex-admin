import assert from "node:assert/strict";
import test from "node:test";
import { deliveryDraftFromRecord, deliveryFormSchema, emptyDeliveryDraft, restoreDeliveryDraft } from "../src/lib/admin-ui/delivery-form";

const baseline = { ...emptyDeliveryDraft(new Date("2026-12-12T02:00:00Z")), company: "Courier", unitId: "unit-1", item: "Parcel" };

test("delivery form validates required fields, phone, and the actual arrival/departure order", () => {
  const bad = deliveryFormSchema().safeParse({ ...baseline, company: "  ", phone: "123", departure: "2026-12-12T07:00:00+06:30" });
  assert.equal(bad.success, false);
  if (!bad.success) assert.deepEqual(bad.error.issues.map((issue) => issue.path[0]), ["company", "phone", "departure"]);
  const valid = deliveryFormSchema().parse({ ...baseline, phone: "+95 912-345-678", departure: "2026-12-12T10:00:00+06:30" });
  assert.equal(valid.phone, "+95912345678");
  assert.equal(valid.company, "Courier");
});

test("editing restores raw values and recoverable drafts without losing the saved baseline", () => {
  const original = deliveryDraftFromRecord({ ...baseline, phone: null, status: "Pending" });
  assert.equal(original.phone, "");
  assert.equal(deliveryFormSchema(original).safeParse(original).success, true);
  assert.equal(deliveryFormSchema().safeParse(original).success, false);
  const draft = restoreDeliveryDraft({ company: "Updated", item: 42, unknown: "ignored" }, original);
  assert.equal(draft.company, "Updated");
  assert.equal(draft.item, "Parcel");
  assert.equal(draft.status, "Pending");
});
