import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyVisitorPassDraft, restoreVisitorPassDraft, validCalendarDate, visitorPassCreateSchema, visitorPassDraftFromRecord,
} from "../src/lib/admin-ui/visitor-pass-create";

const today = "2026-12-12";
const valid = {
  ...emptyVisitorPassDraft(today), visitorName: "  Tun Tun  ", hostUnitId: "unit-1",
  phone: "09-123-456-789", vehicleNo: " YGN-4A-2091 ", purpose: " Guest Visit ",
};

function errors(input: unknown) {
  const parsed = visitorPassCreateSchema(today).safeParse(input);
  if (parsed.success) return {};
  return parsed.error.flatten().fieldErrors;
}

test("valid passes are trimmed, including optional fields and all supported choices", () => {
  const parsed = visitorPassCreateSchema(today).parse(valid);
  assert.equal(parsed.visitorName, "Tun Tun");
  assert.equal(parsed.vehicleNo, "YGN-4A-2091");
  assert.equal(parsed.purpose, "Guest Visit");
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, phone: "", type: "Contractor", status: "Pending" }).success, true);
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, phone: "+95 (9) 1234 5678", type: "Multiple Entry" }).success, true);
});

test("editing preserves original values and historical passes while validating dates", () => {
  const draft = visitorPassDraftFromRecord({ ...valid, phone: null, status: "Revoked", validFrom: "2026-10-22T17:30:00.000Z", validTo: "2026-10-23T17:30:00.000Z" });
  assert.equal(draft.visitorName, valid.visitorName);
  assert.equal(draft.phone, "");
  assert.equal(draft.hostUnitId, "unit-1");
  assert.equal(draft.status, "Revoked");
  assert.equal(draft.validFrom, "2026-10-23");
  assert.equal(draft.validTo, "2026-10-24");
  assert.equal(visitorPassCreateSchema(today, true, draft).safeParse(draft).success, true);
  assert.equal(visitorPassCreateSchema(today).safeParse(draft).success, false);
  assert.equal(visitorPassCreateSchema(today, true, draft).safeParse({ ...draft, validTo: "2026-10-22" }).success, false);
  assert.equal(visitorPassCreateSchema(today, true, draft).safeParse({ ...draft, validFrom: "2026-10-22" }).success, false);
  assert.equal(restoreVisitorPassDraft(draft, today, true).status, "Revoked");
});

test("phone is normalized and vehicle numbers reject punctuation without excluding Myanmar plates", () => {
  assert.equal(visitorPassCreateSchema(today).parse({ ...valid, phone: "+95 (9) 1234-5678" }).phone, "+95912345678");
  assert.equal(visitorPassCreateSchema(today).parse({ ...valid, phone: "09-123-456-789" }).phone, "09123456789");
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, vehicleNo: "!!!@@@###" }).success, false);
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, vehicleNo: "ရန်ကုန် ၁က-၁၂၃၄" }).success, true);
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, vehicleNo: "" }).success, true);
});

test("new dates cannot be backdated, even if the end date is in the future", () => {
  assert.deepEqual(errors({ ...valid, validFrom: "2026-12-11", validTo: "2026-12-20" }).validFrom, ["datePast"]);
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, validFrom: today, validTo: today }).success, true);
});

test("required fields, optional phone format, and field lengths are validated", () => {
  assert.deepEqual(errors({ ...valid, visitorName: "   ", hostUnitId: "" }).visitorName, ["nameRequired"]);
  assert.deepEqual(errors({ ...valid, hostUnitId: "" }).hostUnitId, ["hostRequired"]);
  for (const phone of ["abc", "123", "1234567890123456", "09+12345678", "09123\n45678"]) {
    assert.ok(errors({ ...valid, phone }).phone, phone);
  }
  assert.ok(errors({ ...valid, visitorName: "x".repeat(101) }).visitorName);
  assert.ok(errors({ ...valid, vehicleNo: "x".repeat(41) }).vehicleNo);
  assert.ok(errors({ ...valid, purpose: "x".repeat(201) }).purpose);
  assert.ok(errors({ ...valid, type: "Unknown" }).type);
  assert.ok(errors({ ...valid, status: "Expired" }).status);
});

test("calendar dates must exist, be in order, and include a non-expired end date", () => {
  assert.equal(validCalendarDate("2024-02-29"), true);
  for (const date of ["2026-02-29", "2026-13-01", "2026-12-00", "", "2026-1-1"]) {
    assert.equal(validCalendarDate(date), false, date);
    assert.ok(errors({ ...valid, validFrom: date }).validFrom);
  }
  assert.deepEqual(errors({ ...valid, validFrom: "2026-12-20", validTo: "2026-12-19" }).validTo, ["dateOrder"]);
  assert.deepEqual(errors({ ...valid, validFrom: "2026-12-01", validTo: "2026-12-11" }).validTo, ["datePast"]);
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, validFrom: "2026-12-01", validTo: today }).success, false);
  assert.equal(visitorPassCreateSchema(today).safeParse({ ...valid, validFrom: "2026-12-20", validTo: "2026-12-21" }).success, true);
});

test("unfinished draft fields survive restoration, including optional and pending values", () => {
  const draft = { ...valid, type: "Contractor", status: "Pending", validFrom: "2026-12-14", validTo: "2026-12-20" };
  assert.deepEqual(restoreVisitorPassDraft(JSON.parse(JSON.stringify(draft)), today), draft);
  assert.deepEqual(restoreVisitorPassDraft(null, today), emptyVisitorPassDraft(today));
  const partial = restoreVisitorPassDraft({ visitorName: "Partial", type: "bad", status: "bad", phone: 12 }, today);
  assert.equal(partial.visitorName, "Partial");
  assert.equal(partial.phone, "");
  assert.equal(partial.type, "Single Entry");
  assert.equal(partial.status, "Active");
  assert.equal(partial.validFrom, today);
});
