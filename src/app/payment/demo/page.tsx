"use client";

import { useEffect, useRef, useState } from "react";
import { IconArrowLeft, IconCheck, IconLock, IconPhone } from "@tabler/icons-react";
import { clearOtpNotification, deliverOtpNotification, requireNativeOtpNotifications } from "@/lib/client/futurepay-notifications";
import styles from "./checkout.module.css";

type Checkout = { status: string; billCode: string; amountText: string; transactionId: string | null; billStatus: string; paymentStatus: string | null };

function Wordmark() {
  return <div className={styles.brand} aria-label="AYA Pay">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="ayaRed" x1="0" y1="1" x2=".62" y2="0">
          <stop stopColor="#77000a"/><stop offset=".55" stopColor="#bb0a22"/><stop offset="1" stopColor="#ed2449"/>
        </linearGradient>
      </defs>
      <path fill="url(#ayaRed)" d="M30 98C22 93 1 55 1 38 1 12 26 0 54 1 82 2 101 14 99 30 97 49 67 64 40 71 30 74 30 56 33 42 36 25 50 22 76 23 58 14 29 13 24 36 18 59 29 89 30 98Z"/>
      <path fill="#79000e" opacity=".3" d="M3 29C14 4 65-1 94 22 96 14 78 2 55 1 26 0 8 10 3 29ZM35 69C60 61 92 47 99 27 99 49 66 65 40 71Q36 72 35 69Z"/>
    </svg>
    <span>AYA PAY</span>
  </div>;
}

export default function DemoPaymentPortal() {
  const token = useRef("");
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [standalone, setStandalone] = useState(false);

  async function request(action: "view" | "otp" | "confirm" | "cancel") {
    setBusy(true);
    setError("");
    try {
      if (!token.current) throw new Error("Open this portal from a bill in the Ayer Apex mobile app.");
      if (action === "otp") requireNativeOtpNotifications();
      const response = await fetch("/api/payment/demo", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ token: token.current, action, phone, otp }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to complete payment. Please try again.");
      const { demoOtp, otpExpiresAt, ...checkoutData } = data;
      if (demoOtp) {
        await deliverOtpNotification({ type: "otp", code: demoOtp, expiresAt: otpExpiresAt, sessionId: data.sessionId });
        setOtp("");
      }
      if (data.status === "Completed" || data.status === "Cancelled") clearOtpNotification();
      setCheckout(checkoutData);
      return checkoutData as Checkout;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cannot reach the server. Please try again.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    // The mobile WebView already has a native title and back button.
    setStandalone(!("SkyHavenPayment" in window));
    token.current = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    void request("view");
    // Checkout is loaded once; the capability stays in the fragment for safe reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function returnToApp() {
    const bridge = (window as Window & { SkyHavenPayment?: { postMessage: (message: string) => void } }).SkyHavenPayment;
    if (bridge) bridge.postMessage("close");
    else setError("You can close this page and return to the mobile app.");
  }

  const paid = checkout?.status === "Completed" && checkout.paymentStatus === "Completed" && checkout.billStatus === "Paid";
  const cancelled = checkout?.status === "Cancelled";

  const verifying = checkout?.status === "OtpSent";
  return (
    <main className={styles.page}>
      {standalone && <header className={styles.header}>
        <button type="button" aria-label="Back to app" onClick={returnToApp} disabled={busy}><IconArrowLeft size={26}/></button>
        <strong>AYA Pay</strong>
        <span>Test mode</span>
      </header>}
      <section className={styles.card} aria-busy={busy}>
        <Wordmark />
        {!standalone && <span className={styles.testMode}>Test mode</span>}
        {!checkout && busy && <p role="status">Loading payment details…</p>}
        {checkout && <>
          <div className={styles.amount}>
            <span>{checkout.billCode}</span>
            <strong>{checkout.amountText}</strong>
          </div>
          {paid ? <div className={styles.result} role="status">
            <div className={styles.check}><IconCheck size={42} stroke={3}/></div>
            <h1>Bill marked as paid</h1>
            <p>Your bill status has been updated.</p>
            <div className={styles.reference}><span>Transaction ID</span><span>{checkout.transactionId ? "•••• " + checkout.transactionId.slice(-4) : "—"}</span></div>
            <button className={styles.primary} onClick={returnToApp}>Back to app</button>
          </div> : cancelled || checkout.status === "Completed" ? <div className={styles.result}>
            <h1>{cancelled ? "Payment cancelled" : "Checkout closed"}</h1>
            <p>{cancelled ? "No payment was recorded." : "Return to the app to check your bill status."}</p>
            <button className={styles.primary} onClick={returnToApp}>Back to app</button>
          </div> : <form onSubmit={event => { event.preventDefault(); if (!busy) void request(verifying ? "confirm" : "otp"); }}>
            <h1>{verifying ? "Verify test payment" : "Pay with AYA Pay"}</h1>
            {verifying && <p className={styles.help}>Use only the test code from the Ayer Apex notification. It expires in 3 minutes. Never enter a bank or wallet OTP.</p>}
            <label htmlFor="checkout-entry">{verifying ? "Test OTP" : "Test mobile number"} <span aria-hidden="true">*</span></label>
            <div className={styles.input}>
              {verifying ? <IconLock size={21}/> : <IconPhone size={21}/>}
              {verifying
                ? <input key="otp" id="checkout-entry" placeholder="6-digit test code" inputMode="numeric" autoComplete="off" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} required />
                : <input key="phone" id="checkout-entry" type="tel" placeholder="09XXXXXXXXX" autoComplete="off" maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} required />}
            </div>
            <button className={styles.primary} type="submit" disabled={busy || (verifying && otp.length !== 6)}>{busy ? "Please wait…" : verifying ? "Confirm test payment" : "Get OTP"}</button>
            {verifying && <button type="button" className={styles.change} disabled={busy} onClick={() => { setCheckout({ ...checkout, status: "Created" }); setOtp(""); }}>Change number or request another code</button>}
            <button className={styles.secondary} type="button" disabled={busy} onClick={() => void request("cancel")}>Cancel payment</button>
          </form>}
        </>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {!checkout && !busy && error && <button className={styles.primary} onClick={() => void request("view")}>Retry</button>}
        <p className={styles.disclosure}>Ayer Apex simulation · No money is transferred.{checkout && !paid && !cancelled && checkout.status !== "Completed" && " Confirming marks the bill paid in Ayer Apex."}</p>
      </section>
    </main>
  );
}
