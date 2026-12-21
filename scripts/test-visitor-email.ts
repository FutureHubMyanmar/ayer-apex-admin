import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { deliverVisitorEmail, queueVisitorEmails, visitorApprovalMessage, visitorMessage } from "../src/lib/server/visitor-email";
import { visitorResources } from "../src/lib/server/resources/visitors";

const managers = { status: "Active", role: { is: { status: "Active", name: "Manager" } } };
const pass = {
  id: "pass/1", code: "VP-001", visitorName: "Guest <1>", purpose: "Guest", status: "Active",
  validFrom: new Date("2026-12-21T10:00Z"), validTo: new Date("2026-12-21T12:00Z"),
  hostUnit: { unitNumber: "1001" }, invitedByResident: { name: "Resident A" },
};

test("admin approval email links to the request and escapes visitor details", () => {
  const message = visitorApprovalMessage({
    id: "approval/1", code: "SA-001", visitorName: "Guest <1>", purpose: null, gate: "Main Gate",
    requestedAt: pass.validFrom, hostUnit: pass.hostUnit, status: "Pending",
  }, "https://example.org");
  assert.match(message.subject, /New visitor approval request.*SA-001/);
  assert.match(message.html, /Guest &lt;1&gt;/);
  assert.match(message.text, /Gate: Main Gate/);
  assert.match(message.text, /04:30 PM/);
  assert.doesNotMatch(message.html, /technician/);
  assert.ok(message.html.includes("https://example.org/dashboard/visitors/approval/approval%2F1"));
});

test("visitor email uses the management layout and links to the pass", () => {
  const message = visitorMessage(pass, "https://example.org");
  assert.match(message.subject, /New visitor request.*VP-001/);
  assert.match(message.html, /Guest &lt;1&gt;/);
  assert.doesNotMatch(message.html, /technician/);
  assert.match(message.text, /04:30 PM/);
  assert.match(message.text, /06:30 PM/);
  assert.ok(message.html.includes("https://example.org/dashboard/visitors/registration/pass%2F1"));
});

test("queue once per active Manager only when enabled", async () => {
  const original = process.env.EMAIL_ENABLED;
  const batches: unknown[] = [];
  const approvals: unknown[] = [];
  const afterWrite = visitorResources["visitor-approvals"].afterWrite!;
  const record = { id: "approval-1" };
  const db = {
    visitorApprovalEmailDelivery: { createMany: async (batch: unknown) => approvals.push(batch) },
    user: { findMany: async ({ where }: { where: unknown }) => {
      assert.deepEqual(where, managers);
      return [{ id: "a" }, { id: "b" }];
    } },
    visitorEmailDelivery: { createMany: async (batch: unknown) => batches.push(batch) },
  } as unknown as PrismaClient;
  try {
    process.env.EMAIL_ENABLED = "false";
    await afterWrite(db, record, null);
    await queueVisitorEmails(db, pass.id);
    process.env.EMAIL_ENABLED = "true";
    await afterWrite(db, record, null);
    await afterWrite(db, { ...record, status: "Approved" }, record);
    await afterWrite(db, null, record);
    assert.deepEqual(approvals, [{ data: ["a", "b"].map(userId => ({ approvalId: record.id, userId })), skipDuplicates: true }]);
    await queueVisitorEmails(db, pass.id);
    assert.deepEqual(batches, [{ data: ["a", "b"].map(userId => ({ passId: pass.id, userId })), skipDuplicates: true }]);
  } finally {
    if (original === undefined) delete process.env.EMAIL_ENABLED;
    else process.env.EMAIL_ENABLED = original;
  }
});

for (const result of ["SENT", "SKIPPED", "RETRY"]) {
  test("visitor delivery " + result, async () => {
    const states: string[] = [];
    const db = {
      visitorEmailDelivery: {
        findFirst: async () => ({ passId: pass.id, userId: "a", status: "PENDING", attempts: 0 }),
        updateMany: async ({ data }: { data: { status: string } }) => {
          states.push(data.status);
          return { count: 1 };
        },
      },
      user: { findFirst: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { ...managers, id: "a" });
        return result === "SKIPPED" ? null : { email: "manager@example.org" };
      } },
      visitorPass: { findUnique: async () => pass },
    } as unknown as PrismaClient;
    const sent: string[] = [];
    await deliverVisitorEmail(db, async (email, record) => {
      sent.push(email, record.code);
      if (result === "RETRY") throw new Error("SMTP unavailable");
    });
    assert.deepEqual(sent, result === "SKIPPED" ? [] : ["manager@example.org", pass.code]);
    assert.deepEqual(states, ["PROCESSING", result]);
  });
}
