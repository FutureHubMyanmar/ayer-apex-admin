import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { clearOtpNotification, deliverOtpNotification, requireNativeOtpNotifications } from "../src/lib/client/futurepay-notifications";

const delivery = { type: "otp" as const, code: "123456", sessionId: "checkout-1", expiresAt: new Date(Date.now() + 180000).toISOString() };

function nativeWindow(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const target = Object.assign(new EventTarget(), {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    SkyHavenPayment: undefined as { postMessage: (message: string) => void } | undefined,
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });
  return target;
}

test("native bridge acknowledges delivery for the matching OTP request", async (t) => {
  const target = nativeWindow(t);
  target.SkyHavenPayment = { postMessage: (message) => {
    const sent = JSON.parse(message);
    assert.equal(sent.code, delivery.code);
    assert.equal(sent.sessionId, delivery.sessionId);
    queueMicrotask(() => {
      target.dispatchEvent(new CustomEvent("futurepay-notification", { detail: { requestId: "another-request", delivered: false } }));
      target.dispatchEvent(new CustomEvent("futurepay-notification", { detail: { requestId: sent.requestId, delivered: true } }));
    });
  } };
  await deliverOtpNotification(delivery);
});

test("denied native delivery returns an error instead of pretending the OTP was delivered", async (t) => {
  const target = nativeWindow(t);
  target.SkyHavenPayment = { postMessage: (message) => {
    const { requestId } = JSON.parse(message);
    queueMicrotask(() => target.dispatchEvent(new CustomEvent("futurepay-notification", { detail: { requestId, delivered: false, error: "Enable notifications" } })));
  } };
  await assert.rejects(deliverOtpNotification(delivery), /Enable notifications/);
});

test("web browser without a native bridge cannot request notification delivery", (t) => {
  nativeWindow(t);
  assert.throws(requireNativeOtpNotifications, /updated Ayer Apex mobile app/);
});

test("completion/cancellation requests removal of the native OTP", (t) => {
  const target = nativeWindow(t);
  const messages: string[] = [];
  target.SkyHavenPayment = { postMessage: (message) => messages.push(message) };
  clearOtpNotification();
  assert.deepEqual(messages.map((message) => JSON.parse(message)), [{ type: "clearOtp" }]);
});
