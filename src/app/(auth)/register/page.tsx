import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { Box, Paper, Title, Text, Center, Image } from "@mantine/core";
import { RegisterForm } from "@/components/auth/register-form";

export default async function RegisterPage() {
  const session = await getServerSession(authOptions);

  if (session?.user.active) {
    redirect("/dashboard");
  }

  return (
    <Box
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f0f4f9",
      }}
    >
      <Paper p={{ base: 24, sm: 40 }} radius={16} shadow="sm" style={{ width: 450, maxWidth: "calc(100% - 32px)", background: "white" }}>
        <Center mb="md">
          <Image src="/ayar-apex-emblem.jpg" alt="Ayer Apex logo" h={96} w={144} fit="contain" />
        </Center>
        <Title order={1} ta="center" size="h2" c="#b0163f" mb="xs">Ayer Apex</Title>
        <Title order={2} ta="center" mb="lg" c="#014F86">
          Register
        </Title>
        <Text ta="center" c="dimmed" size="sm" mb={30}>
          Create a new account
        </Text>
        <RegisterForm />
      </Paper>
    </Box>
  );
}
