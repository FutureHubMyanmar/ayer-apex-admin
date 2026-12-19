type NotificationBridge = { postMessage: (message: string) => void };
type Delivery = { type: "otp"; code: string; expiresAt: string; sessionId: string };
type DeliveryResult = { requestId: string; delivered: boolean; error?: string };

const bridge = () => (window as Window & { SkyHavenPayment?: NotificationBridge }).SkyHavenPayment;

export function requireNativeOtpNotifications() {
  if (!bridge()) throw new Error("Open this checkout in the updated Ayer Apex mobile app to receive your test code.");
}

/** The code is forwarded once to the native notification service, never rendered. */
export function deliverOtpNotification(delivery: Delivery) {
  requireNativeOtpNotifications();
  const native = bridge()!;
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.clearTimeout(timeout);
      window.removeEventListener("futurepay-notification", onResult);
    };
    const onResult = (event: Event) => {
      const result = (event as CustomEvent<DeliveryResult>).detail;
      if (!result || result.requestId !== requestId) return;
      cleanup();
      if (result.delivered) resolve();
      else reject(new Error(result.error || "Enable Ayer Apex notifications in your phone settings, then request another code."));
    };
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("The app could not show your OTP notification. Update/restart the app and try again."));
    }, 10_000);
    window.addEventListener("futurepay-notification", onResult);
    try { native.postMessage(JSON.stringify({ ...delivery, requestId })); }
    catch {
      cleanup();
      reject(new Error("Unable to send the test code to your app. Please reopen checkout."));
    }
  });
}

export function clearOtpNotification() {
  bridge()?.postMessage(JSON.stringify({ type: "clearOtp" }));
}
