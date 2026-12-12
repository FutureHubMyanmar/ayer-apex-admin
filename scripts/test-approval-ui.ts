import assert from "node:assert/strict";
import test from "node:test";
import { approvalDraftFromRecord, approvalFormSchema, emptyApprovalDraft, restoreApprovalDraft } from "../src/lib/admin-ui/approval-form";
import { filterApprovals, sortApprovals } from "../src/lib/admin-ui/approval-list";
import { buildApprovalListHref, parseApprovalListParams } from "../src/lib/admin-ui/visitor-approval-nav";
import { approvalTimeline } from "../src/lib/admin-ui/approval-detail";

test("approval filters combine private search and unit with the status filter", () => {
  const rows = [
    { id: "1", code: "SA-10", visitor: "Aung", hostUnit: " A-101 ", status: "Pending", _raw: { requestedAt: "2026-12-12T14:00:00+06:30" } },
    { id: "2", code: "SA-2", visitor: "Mya", hostUnit: "A-101", status: "Approved", _raw: { requestedAt: "2026-12-12T09:00:00+06:30" } },
    { id: "3", code: "SA-3", visitor: "Aung", hostUnit: "A-102", status: "Pending", _raw: { requestedAt: null } },
  ];
  assert.deepEqual(filterApprovals(rows, { search: " AUNG ", unit: "A-101", status: "Pending" }).map((row) => row.id), ["1"]);
  assert.deepEqual(sortApprovals(rows, "requestedAt", "asc").map((row) => row.id), ["2", "1", "3"]);
  assert.deepEqual(sortApprovals(rows, "code", "asc").map((row) => row.id), ["2", "3", "1"]);
});

test("approval form validates and restores edit data without mixing drafts", () => {
  const base = { ...emptyApprovalDraft(new Date("2026-12-12T02:00:00Z")), visitorName: " Aung ", hostUnitId: "unit-1" };
  assert.equal(approvalFormSchema().parse(base).visitorName, "Aung");
  assert.equal(approvalFormSchema().safeParse({ ...base, visitorName: "  ", hostUnitId: "", requestedAt: "invalid" }).success, false);
  const original = approvalDraftFromRecord({ ...base, status: "Legacy" });
  assert.equal(approvalFormSchema(original).safeParse(original).success, true);
  assert.equal(approvalFormSchema().safeParse(original).success, false);
  assert.equal(restoreApprovalDraft({ purpose: "Meeting", status: 12 }, original).status, "Legacy");
  assert.equal(restoreApprovalDraft({ purpose: "Meeting" }, original).purpose, "Meeting");
});

test("approval navigation never puts private search or unit in its URL", () => {
  const href = buildApprovalListHref({ status: "Pending", sort: "requestedAt", dir: "desc", page: 2, search: "private visitor", unit: "A-101" });
  assert.equal(href, "/dashboard/visitors/approval?status=Pending&sort=requestedAt&dir=desc&page=2");
  const parsed = parseApprovalListParams((key) => new URL(href, "https://example.test").searchParams.get(key));
  assert.equal(parsed.status, "Pending");
  assert.equal(parsed.search, "");
  assert.equal(parsed.unit, null);
  const invalid = parseApprovalListParams((key) => ({ status: "Other", sort: "visitorName", page: "-4" } as Record<string, string>)[key] ?? null);
  assert.equal(invalid.status, "All");
  assert.equal(invalid.sort, null);
  assert.equal(invalid.page, 1);
});

test("approval timeline uses only recorded timestamps, not inferred decision events", () => {
  assert.deepEqual(approvalTimeline({ status: "Approved", requestedAt: "-" }), []);
  assert.deepEqual(approvalTimeline({ status: "Rejected", _raw: { createdAt: "2026-12-12T10:05:00+06:30", requestedAt: "2026-12-12T10:00:00+06:30" } }).map((event) => event.kind), ["requested", "created"]);
});
