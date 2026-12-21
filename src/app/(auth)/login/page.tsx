import styles from "../auth.module.css";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { Box, Paper, Title, Text, Center, Image } from "@mantine/core";
import { AuthForm } from "@/components/auth/auth-form";

export default async function LoginPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const session = await getServerSession(authOptions);
  const callback = searchParams.callbackUrl;
  const destination = typeof callback === "string" && callback.startsWith("/dashboard/")
    ? callback : "/dashboard";

  if (session?.user.active) {
    redirect(destination);
  }

  return (
    <Box className={styles.page}
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Paper p={{ base: 24, sm: 40 }} radius={16} shadow="sm" style={{ width: 450, maxWidth: "calc(100% - 32px)", background: "white" }}>
        <Center mb="md" h={82} style={{ overflow: "hidden", alignItems: "flex-start" }}>
          <Image src="/ayar-apex-emblem.jpg" alt="Ayer Apex logo" h={96} w={144} fit="contain" />
        </Center>
        <Title order={1} ta="center" size="h2" c="var(--mantine-primary-color-filled)" mb="xs">
          Ayer Apex
        </Title>
        <Text ta="center" size="sm" c="dimmed" mb="lg">Sign in to your account</Text>
        <AuthForm destination={destination} />
      </Paper>
    </Box>
  );
}
