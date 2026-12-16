"use client";

import { useForm } from "@mantine/form";
import { useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { useRouter } from "next/navigation";
import { IconAlertCircle, IconCheck } from "@tabler/icons-react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { api } from "@/lib/client/api";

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
        <Alert color="teal" icon={<IconCheck size={16} />} title="Account created">
          Your account is waiting for an administrator to activate it. You can sign in once it is approved.
        </Alert>
        <Button component={Link} href="/login" variant="light" color="#b0163f">Back to sign in</Button>
      </Stack>
    );
  }

  return (
    <>
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          {error && (
            <Alert color="red" icon={<IconAlertCircle size={16} />} variant="light">
              {error}
            </Alert>
          )}
          <TextInput
            label="Name"
            placeholder="Your name"
            {...form.getInputProps("name")}
          />
          <TextInput
            label="Email"
            placeholder="your@email.com"
            {...form.getInputProps("email")}
          />
          <PasswordInput
            label="Password"
            placeholder="Your password"
            {...form.getInputProps("password")}
          />
          <PasswordInput
            label="Confirm Password"
            placeholder="Confirm your password"
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="sm" loading={loading}>
            Register
          </Button>
        </Stack>
      </form>


      <Text c="dimmed" size="sm" ta="center" mt="md">
        Already have an account?{" "}
        <Anchor component={Link} href="/login" size="sm" fw={500} c="var(--mantine-primary-color-filled)">
          Sign in
        </Anchor>
      </Text>
    </>
  );
}