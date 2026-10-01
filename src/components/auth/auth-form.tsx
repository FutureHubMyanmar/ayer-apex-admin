"use client";

import { useForm } from "@mantine/form";
import { useState } from "react";
import { TextInput, PasswordInput, Button, Stack, Text, Anchor, Alert } from "@mantine/core";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { IconAlertCircle } from "@tabler/icons-react";
import Link from "next/link";

export function AuthForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    initialValues: {
      email: "",
      password: "",
    },
    validate: {
      email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : "Enter a valid email"),
      password: (v) => (v ? null : "Password is required"),
    },
  });

  const handleSubmit = async (values: typeof form.values) => {
    setLoading(true);
    setError(null);
    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });
    setLoading(false);

    if (result?.ok) {
      // Return to the page that sent us to /login (only same-site dashboard paths)
      const callback = new URLSearchParams(window.location.search).get("callbackUrl");
      router.push(callback?.startsWith("/dashboard") ? callback : "/dashboard");
      router.refresh();
    } else {
      setError("Invalid email or password, or the account is not active yet.");
    }
  };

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
            label="Email"
            placeholder="your@email.com"
            {...form.getInputProps("email")}
          />
          <PasswordInput
            label="Password"
            placeholder="Your password"
            {...form.getInputProps("password")}
          />
          <Button type="submit" fullWidth mt="sm" color="#014F86" loading={loading}>
            Sign in
          </Button>
        </Stack>
      </form>


      <Text c="dimmed" size="sm" ta="center" mt="md">
        Don&apos;t have an account?{" "}
        <Anchor component={Link} href="/register" size="sm" fw={500} c="#014F86">
          Register
        </Anchor>
      </Text>
    </>
  );
}