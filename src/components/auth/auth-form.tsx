"use client";

import { type FormEvent, useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { IconAlertCircle } from "@tabler/icons-react";
import Link from "next/link";

export function AuthForm({ passwordSignInHref }: { passwordSignInHref?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const credentials = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);

    try {
      const signInValues = passwordSignInHref
        ? { trustedNetwork: "true" }
        : { email: credentials.get("email"), password: credentials.get("password") };
      const result = await signIn("credentials", {
        ...signInValues,
        redirect: false,
      });

      if (result?.ok && !result.error) {
        const callback = new URLSearchParams(window.location.search).get("callbackUrl");
        router.push(callback?.startsWith("/dashboard") ? callback : "/dashboard");
        router.refresh();
      } else {
        setError(passwordSignInHref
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
          {!passwordSignInHref && (
            <>
              <TextInput
                id="login-email"
                label="Email"
                type="email"
                name="email"
                value="admin@skyhaven.com"
                defaultValue="admin@skyhaven.com"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="your@email.com"
                required
              />
              <PasswordInput
                id="login-password"
                label="Password"
                value="admin123"
                name="password"
                autoComplete="current-password"
                placeholder="Your password"
                required
              />
            </>
          )}
          <Button type="submit" fullWidth mt="sm" color="#014F86" loading={loading}>
            Sign in
          </Button>
        </Stack>
      </form>
      <Text c="dimmed" size="sm" ta="center" mt="md">
        {passwordSignInHref ? (
          <Anchor component={Link} href={passwordSignInHref} size="sm" c="#014F86">
            Sign in with email and password
          </Anchor>
        ) : (
          <>
            Don&apos;t have an account?{" "}
            <Anchor component={Link} href="/register" size="sm" fw={500} c="#014F86">
              Register
            </Anchor>
          </>
        )}
      </Text>
    </>
  );
}
