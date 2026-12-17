"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { IconAlertCircle } from "@tabler/icons-react";
import Link from "next/link";

export function AuthForm({ passwordSignInHref, defaultEmail = "admin@skyhaven.com", savedDemoLogin, autoLogin, destination = "/dashboard" }: {
  passwordSignInHref?: string;
  defaultEmail?: string;
  autoLogin?: boolean;
  savedDemoLogin?: boolean;
  destination?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (!autoLogin || started.current) return;
    started.current = true;
    const fallback = () => setError("Automatic sign-in failed. Select Sign in to retry.");
    signIn("credentials", { maxDemo: "true", redirect: false }).then(result => {
      if (result?.ok && !result.error) window.location.replace(destination);
      else fallback();
    }).catch(fallback);
  }, [autoLogin, destination]);
  if (autoLogin && !error && !loading) {
    return <Text ta="center" role="status">Signing in to the local demo…</Text>;
  }
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const credentials = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);

    try {
      const signInValues = savedDemoLogin
        ? { maxDemo: "true", email: defaultEmail }
        : passwordSignInHref
        ? { trustedNetwork: "true" }
        : { email: credentials.get("email"), password: credentials.get("password") };
      const result = await signIn("credentials", {
        ...signInValues,
        redirect: false,
      });

      if (result?.ok && !result.error) {
        if (savedDemoLogin) {
          window.location.replace(destination);
          return;
        }
        const callback = new URLSearchParams(window.location.search).get("callbackUrl");
        router.push(callback?.startsWith("/dashboard") ? callback : "/dashboard");
        router.refresh();
      } else {
        setError(savedDemoLogin
          ? "Could not sign in with the saved demo account. Check the local login file."
          : passwordSignInHref
          ? "Could not sign in on this network. Try signing in with your email and password."
          : "Invalid email or password, or the account is not active yet.");
      }
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <form method="post" onSubmit={handleSubmit}>
        <Stack>
          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />} variant="light">
              {error}
            </Alert>
          )}
          {savedDemoLogin ? (
            <Stack gap={4} align="center">
              <Text fw={600}>{defaultEmail}</Text>
              <Text size="sm" c="dimmed">Using the password saved on this computer</Text>
            </Stack>
          ) : !passwordSignInHref && (
            <>
              <TextInput
                id="login-email"
                label="Email"
                type="email"
                name="email"
                defaultValue={defaultEmail}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="your@email.com"
                required
              />
              <PasswordInput
                id="login-password"
                label="Password"
                name="password"
                autoComplete="current-password"
                placeholder="Your password"
                required
              />
            </>
          )}
          <Button type="submit" fullWidth mt="sm" loading={loading}>
            Sign in
          </Button>
        </Stack>
      </form>
      {!savedDemoLogin && <Text c="dimmed" size="sm" ta="center" mt="md">
        {passwordSignInHref ? (
          <Anchor component={Link} href={passwordSignInHref} size="sm" c="var(--mantine-primary-color-filled)">
            Sign in with email and password
          </Anchor>
        ) : (
          <>
            Don&apos;t have an account?{" "}
            <Anchor component={Link} href="/register" size="sm" fw={500} c="var(--mantine-primary-color-filled)">
              Register
            </Anchor>
          </>
        )}
      </Text>}
    </>
  );
}
