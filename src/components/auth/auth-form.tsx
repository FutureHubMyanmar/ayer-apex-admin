"use client";

import { type FormEvent, useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { IconAlertCircle } from "@tabler/icons-react";
import Link from "next/link";

export function AuthForm({ passwordSignInHref, defaultEmail = "admin@ayerapex.com", savedDemoLogin, destination = "/dashboard" }: {
  passwordSignInHref?: string;
  defaultEmail?: string;
  savedDemoLogin?: boolean;
  destination?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
          ? "Demo sign-in failed. Check the local MAX admin account and password."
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
            <>
              <TextInput id="login-email" label="Email" type="email" value={defaultEmail} readOnly autoComplete="off" />
              <TextInput id="login-password" label="Password" type="password" placeholder={"\u2022".repeat(8)} readOnly autoComplete="off" />
            </>
          ) : !passwordSignInHref && (
            <>
              <TextInput
                id="login-email"
                label="Email"
                type="email"
                name="email"
                defaultValue={defaultEmail}
                value="admin@ayerapex.com"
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
                value="14e4df66071e16cfbc6768ca3d886edab5f4"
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
