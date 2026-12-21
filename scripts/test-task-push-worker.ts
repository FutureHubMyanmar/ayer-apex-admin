import assert from "node:assert/strict";
import { test } from "node:test";
import { deliverNextTaskPush } from "../src/lib/server/task-push-worker";

test("committed queue delivery includes an id and marks a successful send", async () => {
  let update: any;
  const db: any = { $queryRaw: async () => [{ id: "job", staffId: "staff", title: "Task", body: "Assigned", data: { taskId: "task" }, attempts: 1 }],
    pushDelivery: { updateMany: async (value: any) => { update = value; } } };
  let sent: any;
  assert.equal(await deliverNextTaskPush(db, async message => { sent = message; return true; }), true);
  assert.equal(sent.data.deliveryId, "job");
  assert.equal(update.data.status, "SENT");
  assert.ok(update.where.leaseToken);
});

test("failed delivery retries and is marked failed after the fifth attempt", async () => {
  let attempts = 1;
  let update: any;
  const db: any = { $queryRaw: async () => [{ id: "job", staffId: "staff", data: {}, attempts }],
    pushDelivery: { updateMany: async (value: any) => { update = value; } } };
  await deliverNextTaskPush(db, async () => false);
  assert.equal(update.data.status, "RETRY");
  attempts = 5;
  await deliverNextTaskPush(db, async () => false);
  assert.equal(update.data.status, "FAILED");
});

test("a technician assignment queued for a previously linked staff account is not sent", async () => {
  let update: any;
  const db: any = {
    $queryRaw: async () => [{ id: "job", staffId: "former-staff", data: { taskId: "task", technicianId: "tech" }, attempts: 1 }],
    workOrder: { findFirst: async ({ where }: any) => {
      assert.equal(where.technician.mobileStaff.is.id, "former-staff");
      return null;
    } },
    pushDelivery: { updateMany: async (value: any) => { update = value; } },
  };
  assert.equal(await deliverNextTaskPush(db, async () => assert.fail("Stale notification was sent")), true);
  assert.equal(update.data.status, "FAILED");
});
