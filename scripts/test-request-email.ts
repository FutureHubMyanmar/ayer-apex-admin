// node --import tsx --test scripts/test-request-email.ts
import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { deliverRequestEmail, queueRequestEmails, requestMessage } from "../src/lib/server/request-email";

const request = { id: "abc", code: "REQ-001", unit: { unitNumber: "A<2>" }, category: "Cleaning", priority: "Medium", description: "Leak <test>", status: "Pending", createdAt: new Date() };

test("disabled by default; enabled queues one job per eligible user", async () => {
  const original = process.env.EMAIL_ENABLED;
  const batches: unknown[] = [];
  const db = {
    user: { findMany: async ({ where }: { where: { status: string; role: { is: { permissions: unknown } } } }) => {
      assert.equal(where.status, "Active");
      assert.deepEqual(where.role.is.permissions, { array_contains: ["maintenance"] });
      return [{ id: "admin" }, { id: "mgr" }];
    } },
    requestEmailDelivery: { createMany: async (batch: unknown) => batches.push(batch) },
  } as unknown as PrismaClient;
  try {
    delete process.env.EMAIL_ENABLED;
    await queueRequestEmails(db, "abc");
    assert.equal(batches.length, 0);
    process.env.EMAIL_ENABLED = "true";
    await queueRequestEmails(db, "abc");
    assert.deepEqual(batches, [{ data: [{ requestId: "abc", userId: "admin" }, { requestId: "abc", userId: "mgr" }], skipDuplicates: true }]);
  } finally {
    if (original === undefined) delete process.env.EMAIL_ENABLED;
    else process.env.EMAIL_ENABLED = original;
  }
});

test("dashboard link and escaped unit", () => {
  const msg = requestMessage(request, "https://example.org");
  assert.doesNotMatch(msg.html + msg.text, /sky\s*haven/i);
  assert.match(msg.html, /Leak &lt;test&gt;/);
  assert.match(msg.html, /A&lt;2&gt;/);
  assert.ok(msg.text.includes("https://example.org/dashboard/maintenance/abc"));
});

for (const outcome of ["SENT", "RETRY", "FAILED", "SKIPPED", "lost claim"]) {
  test(outcome, async () => {
    const states: string[] = [];
    let calls = 0;
    const db = {
      requestEmailDelivery: {
        findFirst: async () => ({ requestId: "abc", userId: "admin", status: "RETRY", attempts: outcome === "FAILED" ? 4 : 1 }),
        updateMany: async ({ data }: { data: { status: string } }) => {
          states.push(data.status);
          return { count: outcome === "lost claim" ? 0 : 1 };
        },
      },
      user: { findFirst: async () => outcome === "SKIPPED" ? null : { email: "admin@example.org" } },
      maintenanceRequest: { findUnique: async () => request },
    } as unknown as PrismaClient;
    await deliverRequestEmail(db, async () => {
      calls++;
      if (outcome !== "SENT") throw new Error("Simulated SMTP failure");
    });
    assert.equal(calls, ["lost claim", "SKIPPED"].includes(outcome) ? 0 : 1);
    assert.deepEqual(states, outcome === "lost claim" ? ["PROCESSING"] : ["PROCESSING", outcome]);
  });
}
