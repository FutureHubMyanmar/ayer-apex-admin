"use client";

import { useForm } from "@mantine/form";
import { useState, type ReactNode } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { useRouter } from "next/navigation";
import { IconAlertCircle, IconCheck, IconLock, IconMail, IconUser } from "@tabler/icons-react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { api } from "@/lib/client/api";
import styles from "./login.module.css";

const field = {
  variant: "unstyled",
  size: "lg",
  classNames: { input: styles.input, section: styles.icon, error: styles.error },
} as const;

const passwordField = {
  ...field,
  autoComplete: "new-password",
  leftSection: <IconLock size={22} stroke={1.5} aria-hidden />,
  classNames: { ...field.classNames, innerInput: styles.password, visibilityToggle: styles.toggle },
};

function withAsterisk(error: ReactNode) {
  return typeof error === "string" && error ? `*${error}` : error;
}

export function RegisterForm() {
  const router = useRouter();
  const form = useForm({
    initialValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    validate: {
      name: (v) => (v.trim().length >= 2 ? null : "Name is too short"),
      email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : "Enter a valid email"),
      password: (v) => (v.length >= 6 ? null : "Password must be at least 6 characters"),
      confirmPassword: (v, values) => (v === values.password ? null : "Passwords do not match"),
    },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ active: boolean }>("/api/register", {
        method: "POST",
        json: { name: values.name, email: values.email, password: values.password },
      });
      if (res.active) {
        // First account on a fresh install: sign straight in
        await signIn("credentials", { email: values.email, password: values.password, redirect: false });
        router.push("/dashboard");
        router.refresh();
      } else {
        setPending(true);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (pending) {
    return (
      <Stack>
        <Alert color="teal" icon={<IconCheck size={16} />} title="Account created"
          classNames={{ message: styles.approvalMessage }}>
          Your account is waiting for an administrator to activate it. You can sign in once it is approved.
        </Alert>
        <Button component={Link} href="/login" size="lg" className={styles.submit}>Back to sign in</Button>
      </Stack>
    );
  }

  return (
    <>
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="lg">
          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />} variant="light" classNames={{ message: styles.alertMessage }}>
              {error}
            </Alert>
          )}
          <TextInput
            {...field}
            id="register-name" name="name" aria-label="Name" autoComplete="name"
            placeholder="Enter your name"
            leftSection={<IconUser size={22} stroke={1.5} aria-hidden />}
            {...form.getInputProps("name")}
            error={withAsterisk(form.errors.name)}
          />
          <TextInput
            {...field}
            id="register-email" name="email" aria-label="Email" inputMode="email" autoComplete="email"
            autoCapitalize="none" spellCheck={false} placeholder="Enter your email"
            leftSection={<IconMail size={22} stroke={1.5} aria-hidden />}
            {...form.getInputProps("email")}
            error={withAsterisk(form.errors.email)}
          />
          <PasswordInput
            {...passwordField}
            id="register-password" name="password" aria-label="Password" placeholder="Enter your password"
            visibilityToggleButtonProps={{ "aria-label": "Toggle password visibility" }}
            {...form.getInputProps("password")}
            error={withAsterisk(form.errors.password)}
          />
          <PasswordInput
            {...passwordField}
            id="register-confirm-password" name="confirmPassword" aria-label="Confirm password" placeholder="Confirm your password"
            visibilityToggleButtonProps={{ "aria-label": "Toggle confirmation password visibility" }}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="sm" size="lg" loading={loading} className={styles.submit}>
            Register
          </Button>
        </Stack>
      </form>
      <Text size="sm" ta="center" mt="xl">
        Already have an account?{" "}
        <Anchor component={Link} href="/login" size="sm" fw={600} className={styles.link}>
          Sign in
        </Anchor>
      </Text>
    </>
  );
}
