"use client";

import { type FormEvent, useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { signIn } from "next-auth/react";
import { IconAlertCircle } from "@tabler/icons-react";
import Link from "next/link";

export function AuthForm({ destination }: { destination: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const credentials = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email: credentials.get("email"),
        password: credentials.get("password"),
        redirect: false,
      });
      if (result?.ok && !result.error) {
        window.location.replace(destination);
        return;
      }
      setError("Invalid email or password, or the account is not active yet.");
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
          <TextInput id="login-email" label="Email" name="email" type="email"
            autoComplete="username" autoCapitalize="none" spellCheck={false}
            placeholder="your@email.com" required />
          <PasswordInput id="login-password" label="Password" name="password"
            autoComplete="current-password" placeholder="Your password" required />
          <Button type="submit" fullWidth mt="sm" loading={loading}>
            Sign in
          </Button>
        </Stack>
      </form>
      <Text c="dimmed" size="sm" ta="center" mt="md">
        Don&apos;t have an account?{" "}
        <Anchor component={Link} href="/register" size="sm" fw={500} c="var(--mantine-primary-color-filled)">
          Register
        </Anchor>
      </Text>
    </>
  );
}
