import styles from "../auth.module.css";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { authOptions } from "@/lib/auth";
import { allowMaxDemoLogin, MAX_DEMO_ADMIN } from "@/lib/server/max-demo-login";
import { Box, Paper, Text, Center, Image, Title } from "@mantine/core";
import { AuthForm } from "@/components/auth/auth-form";
import { DASHBOARD_NETWORK_HEADER, trustedDashboardAccount } from "@/lib/server/trusted-dashboard-network";

export default async function LoginPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const session = await getServerSession(authOptions);
  const savedDemoLogin = allowMaxDemoLogin(headers().get("host"), headers().get("x-forwarded-for"));
  const autoLogin = savedDemoLogin && searchParams.account !== "1" && searchParams.signedOut !== "1";
  const callback = searchParams.callbackUrl;
  const destination = typeof callback === "string" && callback.startsWith("/dashboard/")
    ? callback : savedDemoLogin ? "/dashboard/overview/property" : "/dashboard";

  if (session?.user.active) {
    redirect(destination);
  }

  const database = new URL(process.env.DATABASE_URL!).pathname;
  const demoEmail = database === "/max_residence_demo_full" ? MAX_DEMO_ADMIN
    : database === "/max_residence_demo20" ? "admin@max.example" : undefined;
  let passwordSignInHref: string | undefined;
  if (!demoEmail && searchParams.account !== "1" && trustedDashboardAccount(headers().get(DASHBOARD_NETWORK_HEADER))) {
    const params = new URLSearchParams({ account: "1" });
    if (typeof searchParams.callbackUrl === "string") params.set("callbackUrl", searchParams.callbackUrl);
    passwordSignInHref = `/login?${params}`;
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
        <Center mb="md">
          <Image src="/ayar-apex-emblem.jpg" alt="Ayer Apex logo" h={96} w={144} fit="contain" />
        </Center>
        <Title order={1} ta="center" size="h2" c="var(--mantine-primary-color-filled)" mb="xs">Ayer Apex</Title>
        <Text ta="center" c="dimmed" size="sm" mb={30}>
          Smart Solution Management Portal
        </Text>
        <AuthForm passwordSignInHref={passwordSignInHref} defaultEmail={demoEmail} savedDemoLogin={savedDemoLogin} autoLogin={autoLogin} destination={destination} />
      </Paper>
    </Box>
  );
}
