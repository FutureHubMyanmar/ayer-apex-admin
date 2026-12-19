import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { maintenanceMessage } from "../src/lib/server/maintenance-email-template";
import { deliverMaintenanceEmail, notifyMaintenanceSubmitted } from "../src/lib/server/maintenance-email";
import { dueEmail } from "../src/lib/server/email-delivery";

const request = {
  id: "abc", code: "REQ-123", category: "Plumbing", status: "Pending", unit: { unitNumber: "Unit #1021" },
  description: "Water <leak>\nKitchen\nRequested by Resident via mobile app", createdAt: new Date("2026-12-16T05:00:00Z"),
};

test("maintenance email uses the Ayer Apex template with escaped resident data", () => {
  const msg = maintenanceMessage(request, "https://example.org");
  assert.doesNotMatch(msg.html + msg.text, /sky\s*haven/i);
  assert.equal(msg.subject, "New service request for Unit #1021");
  for (const part of ['alt="Ayer Apex"', 'class="scene"', "New service request</h1>", "REQ-123</div>",
    "Water &lt;leak&gt;<br>Kitchen", "16 Dec 2026, 11:30 AM", "Pending Approval",
    "Ayer Apex Management System", "https://example.org/dashboard/maintenance/abc"]) assert.ok(msg.html.includes(part));
  assert.doesNotMatch(msg.html, /Requested by|SR-2026-00125|<leak>/);
});

test("dashboard receives notifications even with email disabled, only Managers get mail", async () => {
  const original = process.env.EMAIL_ENABLED;
  const alerts: string[] = [];
  const batches: unknown[] = [];
  const db = {
    user: { findMany: async () => ["Admin", "Manager", "Super Admin"].map(name => ({ id: name, role: { name } })) },
    staff: { findMany: async () => [] },
    counter: { upsert: async () => ({ value: alerts.length + 1 }) },
    notification: { create: async ({ data }: { data: { userId: string; requestId: string; type: string } }) => {
      assert.equal(data.requestId, request.id);
      assert.equal(data.type, "REQUEST_SUBMITTED");
      alerts.push(data.userId);
    } },
    requestEmailDelivery: { createMany: async (batch: unknown) => batches.push(batch) },
  } as unknown as PrismaClient;
  try {
    for (const enabled of ["false", "true"]) {
      alerts.length = 0;
      process.env.EMAIL_ENABLED = enabled;
      await notifyMaintenanceSubmitted(db, request, "1021");
      assert.deepEqual(alerts, ["Admin", "Manager", "Super Admin"]);
      if (enabled === "false") assert.equal(batches.length, 0);
    }
    assert.deepEqual(batches, [{ data: [{ requestId: request.id, userId: "Manager", status: "MAINTENANCE_PENDING" }], skipDuplicates: true }]);
  } finally {
    if (original === undefined) delete process.env.EMAIL_ENABLED;
    else process.env.EMAIL_ENABLED = original;
  }
});

test("maintenance retries stay isolated and delivery rechecks Manager role", async () => {
  let status = "MAINTENANCE_PENDING";
  let attempts = 0;
  let manager = true;
  const db = {
    requestEmailDelivery: {
      findFirst: async ({ where }: ReturnType<typeof dueEmail>) => {
        assert.ok(where.status.in.every(s => !dueEmail(new Date()).where.status.in.includes(s)));
        return where.status.in.includes(status) ? { requestId: request.id, userId: "mgr", attempts, status } : null;
      },
      updateMany: async ({ where, data }: { where: { status: string }; data: { status: string } }) => {
        assert.equal(where.status, status);
        status = data.status;
        if (status === "MAINTENANCE_PROCESSING") attempts++;
        return { count: 1 };
      },
    },
    user: { findFirst: async ({ where }: { where: { role: { is: { name: string } } } }) => {
      assert.equal(where.role.is.name, "Manager");
      return manager ? { email: "mgr@example.org" } : null;
    } },
    maintenanceRequest: { findUnique: async () => request },
  } as unknown as PrismaClient;
  await deliverMaintenanceEmail(db, async () => { throw new Error("Simulated failure"); });
  assert.equal(status, "MAINTENANCE_RETRY");
  await deliverMaintenanceEmail(db, async email => { assert.equal(email, "mgr@example.org"); });
  assert.equal(status, "SENT");
  assert.equal(await deliverMaintenanceEmail(db, async () => assert.fail()), false);
  status = "MAINTENANCE_PENDING";
  manager = false;
  await deliverMaintenanceEmail(db, async () => assert.fail());
  assert.equal(status, "SKIPPED");
});
