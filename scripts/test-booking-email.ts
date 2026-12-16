import { amenityResources } from "../src/lib/server/resources/visitors";
import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { bookingMessage, deliverBookingEmail, queueBookingEmails } from "../src/lib/server/booking-email";

const managers = { status: "Active", role: { is: { status: "Active", name: "Manager" } } };
const booking = {
  code: "BQ-001", room: "BBQ Area", kind: "BBQ", guests: 3, note: "Table <4>", status: "Pending",
  startAt: new Date("2026-12-17T10:00Z"), endAt: new Date("2026-12-17T12:00Z"),
  unit: { unitNumber: "1001" }, resident: { name: "Resident" },
};

test("queue only active Managers, one job per booking and user", async () => {
  const original = process.env.EMAIL_ENABLED;
  const batches: unknown[] = [];
  const db = {
    user: { findMany: async ({ where }: { where: unknown }) => {
      assert.deepEqual(where, managers);
      return [{ id: "one" }, { id: "two" }];
    } },
    bookingEmailDelivery: { createMany: async (batch: unknown) => batches.push(batch) },
  } as unknown as PrismaClient;
  try {
    delete process.env.EMAIL_ENABLED;
    await queueBookingEmails(db, "abc");
    assert.equal(batches.length, 0);
    process.env.EMAIL_ENABLED = "true";
    await queueBookingEmails(db, "abc");
    assert.deepEqual(batches, [{ data: [{ bookingId: "abc", userId: "one" }, { bookingId: "abc", userId: "two" }], skipDuplicates: true }]);
    for (const kind of ["gym", "pool", "bbq", "event", "meeting"]) {
      const hook = amenityResources[kind + "-bookings"].afterWrite!;
      const before: number = batches.length;
      await hook(db, { id: kind }, null);
      await hook(db, { id: kind }, { id: kind });
      await hook(db, null, { id: kind });
      assert.equal(batches.length, before + 1);
    }
  } finally {
    if (original === undefined) delete process.env.EMAIL_ENABLED;
    else process.env.EMAIL_ENABLED = original;
  }
});

test("Gym and meeting emails omit Guests regardless of count", () => {
  for (const guests of [0, 3]) {
    for (const kind of ["GYM", "MEETING", "POOL", "BBQ", "EVENT"]) {
      const message = bookingMessage({ ...booking, kind, guests }, "https://example.org");
      const expected = ["POOL", "BBQ", "EVENT"].includes(kind);
      assert.equal(message.html.includes(">Guests</th>"), expected);
      assert.equal(message.text.includes("Guests: " + guests), expected);
    }
  }
});

test("Myanmar time and dashboard links for every mobile booking kind", () => {
  for (const kind of ["GYM", "POOL", "MEETING", "BBQ", "EVENT"]) {
    const message = bookingMessage({ ...booking, kind }, "https://example.org");
    assert.doesNotMatch(message.html + message.text, /sky\s*haven/i);
    assert.match(message.html, /Table &lt;4&gt;/);
    assert.match(message.html, /Pending/);
    assert.match(message.text, /04:30 PM/);
    assert.match(message.text, /06:30 PM/);
    assert.ok(message.text.includes("https://example.org/dashboard/amenities/" + kind.toLowerCase()));
  }
});

for (const outcome of ["SENT", "RETRY", "SKIPPED", "EAUTH"]) {
  test("booking delivery " + outcome, async () => {
    const states: string[] = [];
    const addresses: string[] = [];
    const db = {
      bookingEmailDelivery: {
        findFirst: async () => ({ bookingId: "abc", userId: "one", status: "PENDING", attempts: 0 }),
        updateMany: async ({ data }: { data: { status: string } }) => {
          states.push(data.status);
          return { count: 1 };
        },
      },
      user: { findFirst: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { ...managers, id: "one" });
        return outcome === "SKIPPED" ? null : { email: "one@example.org" };
      } },
      amenityBooking: { findUnique: async () => booking },
    } as unknown as PrismaClient;
    const delivery = deliverBookingEmail(db, async (email) => {
      addresses.push(email);
      if (outcome === "EAUTH") throw Object.assign(new Error("Login rejected"), { code: "EAUTH" });
      if (outcome === "RETRY") throw new Error("SMTP unavailable");
    });
    if (outcome === "EAUTH") await assert.rejects(delivery, { code: "EAUTH" });
    else await delivery;
    assert.deepEqual(addresses, outcome === "SKIPPED" ? [] : ["one@example.org"]);
    assert.deepEqual(states, ["PROCESSING", outcome === "EAUTH" ? "RETRY" : outcome]);
  });
}
