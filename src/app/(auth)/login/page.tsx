import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { Box, Paper, Text, Center, Image } from "@mantine/core";
import { AuthForm } from "@/components/auth/auth-form";

export default async function LoginPage() {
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
          <Image src="/sky-haven-skyline.png" alt="Sky Haven logo" h={144} w={216} fit="contain" />
        </Center>
        <Text ta="center" c="dimmed" size="sm" mb={30}>
          Smart Solution Management Portal
        </Text>
        <AuthForm />
      </Paper>
    </Box>
  );
}
