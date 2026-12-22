"use client";

import { type FormEvent, useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { signIn } from "next-auth/react";
import { IconAlertCircle, IconLock, IconUser } from "@tabler/icons-react";
import Link from "next/link";
import styles from "./login.module.css";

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
        <Stack gap="lg">
          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />} variant="light"
              classNames={{ message: styles.alertMessage, icon: styles.alertIcon }}>
              {error}
            </Alert>
          )}
          <TextInput id="login-email" aria-label="Email" name="email" type="email"
            autoComplete="username" autoCapitalize="none" spellCheck={false}
            placeholder="Enter your email" variant="unstyled" size="lg" required withAsterisk={false}
            leftSection={<IconUser size={22} stroke={1.5} aria-hidden />}
            classNames={{ input: styles.input, section: styles.icon }} />
          <PasswordInput id="login-password" aria-label="Password" name="password"
            autoComplete="current-password" placeholder="Enter your password" variant="unstyled" size="lg" required withAsterisk={false}
            leftSection={<IconLock size={22} stroke={1.5} aria-hidden />}
            visibilityToggleButtonProps={{ "aria-label": "Toggle password visibility" }}
            classNames={{ input: styles.input, innerInput: styles.password, section: styles.icon, visibilityToggle: styles.toggle }} />
          <Button type="submit" fullWidth mt="sm" size="lg" loading={loading} className={styles.submit}>
            Sign in
          </Button>
        </Stack>
      </form>
      <Text size="sm" ta="center" mt="xl">
        Don&apos;t have an account?{" "}
        <Anchor component={Link} href="/register" size="sm" fw={600} className={styles.link}>
          Register
        </Anchor>
      </Text>
    </>
  );
}
