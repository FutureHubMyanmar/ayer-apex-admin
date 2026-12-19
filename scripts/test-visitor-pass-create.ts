import assert from "node:assert/strict";
import test from "node:test";
import type { Session } from "next-auth";
import {
  emptyVisitorPassDraft, restoreVisitorPassDraft, unchangedVisitorValidity, validCalendarDate, visitorPassCreateSchema, visitorPassDraftFromRecord,
} from "../src/lib/admin-ui/visitor-pass-create";
import { mobileInviteCreateSchema, mobileInviteEditSchema, notifyMobileInviteCreated, serializePass } from "../src/lib/server/mobile-invites";
import type { Tx } from "../src/lib/server/resources/types";
import { visitorResources } from "../src/lib/server/resources/visitors";
import { dashboardNotificationScope, VISITOR_INVITE_CREATED } from "../src/lib/visitor-invite-notifications";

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

test("mobile invites create a website notification for each eligible admin", async () => {
  const notifications: unknown[] = [];
  const tx = {
    user: { findMany: async (query: unknown) => {
      assert.deepEqual(query, {
        where: { status: "Active", role: { is: {
          name: { in: ["Super Admin", "Admin", "Manager"] }, status: "Active", permissions: { array_contains: ["visitors"] },
        } } },
        select: { id: true },
      });
      return [{ id: "admin" }, { id: "manager" }];
    } },
    counter: { upsert: async () => ({ value: notifications.length + 1 }) },
    notification: { create: async ({ data }: { data: unknown }) => { notifications.push(data); } },
  } as unknown as Tx;

  await notifyMobileInviteCreated(tx, "VP-017");
  assert.deepEqual(notifications, ["admin", "manager"].map((userId, index) => ({
    code: `NOT-00${index + 1}`, userId, type: VISITOR_INVITE_CREATED,
    title: "New visitor invite", message: "A resident created visitor pass VP-017.",
  })));
});

test("the dashboard only shows invite notifications to accounts with Visitors permission", () => {
  const session = (permissions: string[], active = true) => ({
    user: { id: "admin", active, permissions },
  } as Session);
  assert.deepEqual(dashboardNotificationScope(session(["visitors"])), { userId: "admin", type: VISITOR_INVITE_CREATED });
  assert.deepEqual(dashboardNotificationScope(session(["maintenance"])), { userId: "admin", type: { not: VISITOR_INVITE_CREATED } });
  assert.deepEqual(dashboardNotificationScope(session(["maintenance", "visitors"])), { userId: "admin" });
  assert.equal(dashboardNotificationScope(session([])), null);
  assert.equal(dashboardNotificationScope(session(["visitors"], false)), null);
});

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
  assert.equal(draft.validFrom, "2026-10-23T00:00");
  assert.equal(draft.validTo, "2026-10-24T00:00");
  assert.equal(unchangedVisitorValidity("2026-10-23", draft.validFrom), true);
  assert.equal(unchangedVisitorValidity("2026-10-23T00:01", draft.validFrom), false);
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

test("admin passes save both times in Myanmar and reject an empty validity window", () => {
  const timed = { ...valid, validFrom: `${today}T09:30`, validTo: `${today}T11:00` };
  const parsed = visitorPassCreateSchema(today).parse(timed);
  const stored = visitorResources["visitor-passes"].schema.parse(parsed);
  assert.equal(stored.validFrom.toISOString(), `${today}T03:00:00.000Z`);
  assert.equal(stored.validTo.toISOString(), `${today}T04:30:00.000Z`);
  assert.deepEqual(errors({ ...timed, validTo: timed.validFrom }).validTo, ["dateOrder"]);
  assert.deepEqual(errors({ ...timed, validFrom: `${today}T24:00` }).validFrom, ["dateRequired"]);
});

test("mobile invites accept timed and date-only ranges and return precise timestamps", () => {
  const fields = { name: "Test Visitor", visitType: "Guest" };
  const timed = mobileInviteCreateSchema.parse({ ...fields, validFrom: `${today}T09:30`, validTo: `${today}T04:30:00Z` });
  assert.equal(timed.validFrom.toISOString(), `${today}T03:00:00.000Z`);
  assert.equal(timed.validTo.toISOString(), `${today}T04:30:00.000Z`);
  const legacy = mobileInviteCreateSchema.parse({ ...fields, validFrom: today, validTo: today });
  assert.equal(legacy.validTo.toISOString(), `${today}T17:29:59.999Z`);
  assert.equal(mobileInviteCreateSchema.safeParse({ ...fields, validFrom: `${today}T09:30`, validTo: `${today}T09:00` }).success, false);
  assert.equal(mobileInviteEditSchema.safeParse({ validTo: `${today}T11:30+06:30` }).success, true);
  assert.equal(mobileInviteEditSchema.safeParse({ hostUnitId: "another-unit" }).success, false);

  const result = serializePass({
    ...timed, id: "pass", code: "VP-001", visitorName: timed.name, purpose: null, status: "Active", phone: null, vehicleNo: null, createdAt: timed.validFrom,
  });
  assert.equal(result.validFrom, today);
  assert.equal(result.validFromAt, `${today}T09:30:00.000+06:30`);
  assert.equal(result.validToAt, `${today}T11:00:00.000+06:30`);
});
