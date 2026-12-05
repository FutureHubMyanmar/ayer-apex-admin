"use client";

import { cancelButtonProps } from "@/components/crud/form-action-props";

import { useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Center, Code, Container, createTheme, Group, Loader, MantineProvider, Paper, Stack, Text, TextInput, ThemeIcon, Title } from "@mantine/core";
import { IconCheck, IconLock, IconPhone } from "@tabler/icons-react";
import { clearOtpNotification, deliverOtpNotification, requireNativeOtpNotifications } from "@/lib/client/futurepay-notifications";

type Checkout = { status: string; billCode: string; amountText: string; transactionId: string | null; billStatus: string; paymentStatus: string | null };

const FUTURE_PAY_COLOR = "#C70C1A";
const futurePayTheme = createTheme({
  primaryColor: "futurePay",
  primaryShade: 6,
  defaultRadius: "md",
  colors: {
    futurePay: ["#FFF1F2", "#FFE3E5", "#FFC5CA", "#FF9CA5", "#F96F7D", "#E84051", FUTURE_PAY_COLOR, "#A30915", "#800610", "#5C040B"],
  },
});

export default function DemoPaymentPortal() {
  const token = useRef("");
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  async function request(action: "view" | "otp" | "confirm" | "cancel") {
    setBusy(true);
    setError("");
    try {
      if (!token.current) throw new Error("Open this portal from a bill in the Sky Haven mobile app.");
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

  return (
    <MantineProvider theme={futurePayTheme} forceColorScheme="light">
    <Center mih="100dvh" bg="#F1F5F9" p="md">
      <Container size={440} w="100%" px={0}>
        <Paper withBorder shadow="md" radius="md" p="xl">
          <Stack gap="lg">
            <Group justify="space-between"><Text fw={800} c={FUTURE_PAY_COLOR} size="xl">FuturePay</Text><Badge color="futurePay" variant="light">Demo mode</Badge></Group>
            <Alert color="orange" title="Simulated payment">
              No money is transferred and no SMS is sent. Use a test phone number. Completing this demo marks this bill as paid in the connected admin system.
            </Alert>
            {!checkout && busy && <Stack align="center" gap="xs" role="status" aria-live="polite"><Loader /><Text size="sm" c="dimmed">Loading payment details...</Text></Stack>}
            {checkout && <>
              <Stack gap={4}>
                <Text size="sm" c="dimmed">{checkout.billCode}</Text>
                <Title order={1} c={FUTURE_PAY_COLOR}>{checkout.amountText}</Title>
              </Stack>
              {paid ? <>
                <ThemeIcon size={64} radius="md" color="teal" variant="light"><IconCheck size={36} /></ThemeIcon>
                <Title order={2}>Payment successful</Title>
                <Text>The bill is paid. Your transaction is saved in Sky Haven admin.</Text>
                <Stack gap={4}><Text size="sm" c="dimmed">Transaction ID</Text><Code style={{ overflowWrap: "anywhere", whiteSpace: "normal" }}>{checkout.transactionId}</Code></Stack>
                <Button size="lg" onClick={returnToApp}>Back to app</Button>
              </> : cancelled ? <>
                <Title order={2}>Payment cancelled</Title>
                <Text>No payment was recorded.</Text>
                <Button onClick={returnToApp}>Back to app</Button>
              </> : checkout.status === "Completed" ? <>
                <Alert color="orange">This checkout has already been processed. Return to the app to check the current bill and payment status.</Alert>
                <Button onClick={returnToApp}>Back to app</Button>
              </> : <>
                <Title order={2}>{checkout.status === "OtpSent" ? "Verify your payment" : "Pay with your phone"}</Title>
                <form onSubmit={(event) => { event.preventDefault(); void request(checkout.status === "OtpSent" ? "confirm" : "otp"); }}>
                  <Stack>
                    {checkout.status === "OtpSent" ? <>
                      <Alert color="futurePay" title="Check your phone notifications">
                        Open the FuturePay verification notification and enter its six digit code below. The code expires in 3 minutes.
                      </Alert>
                      <TextInput label="OTP code" placeholder="6 digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.currentTarget.value.replace(/\D/g, ""))} leftSection={<IconLock size={18} />} required />
                      <Button type="submit" size="lg" loading={busy} disabled={otp.length !== 6}>Confirm demo payment</Button>
                      <Button variant="subtle" disabled={busy} onClick={() => { setCheckout({ ...checkout, status: "Created" }); setOtp(""); }}>Change phone / request another code</Button>
                    </> : <>
                      <TextInput label="Test phone number" placeholder="09xxxxxxxxx" type="tel" autoComplete="tel" value={phone} maxLength={30} onChange={(event) => setPhone(event.currentTarget.value)} leftSection={<IconPhone size={18} />} required />
                      <Button type="submit" size="lg" loading={busy}>GET OTP</Button>
                    </>}
                  </Stack>
                </form>
                <Button {...cancelButtonProps} type="button" disabled={busy} onClick={() => void request("cancel")}>Cancel payment</Button>
              </>}
            </>}
            {error && <Alert color="red" role="alert">{error}</Alert>}
            {!checkout && !busy && error && <Button variant="light" onClick={() => void request("view")}>Retry</Button>}
            <Text ta="center" size="xs" c="dimmed">FuturePay · Demo checkout</Text>
          </Stack>
        </Paper>
      </Container>
    </Center>
    </MantineProvider>
  );
}
