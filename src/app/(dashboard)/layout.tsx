import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-myanmar";
import "@fontsource-variable/red-hat-display";
import "@fontsource-variable/reddit-mono";
import { canManageHikCentral } from "@/lib/server/hikcentral-access";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { DashboardAppShell } from "@/components/dashboard/dashboard-app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user.active) {
    redirect("/login");
  }

  return (
    <DashboardAppShell session={session} showIntegrations={canManageHikCentral(session)}>
      {children}
    </DashboardAppShell>
  );
}
