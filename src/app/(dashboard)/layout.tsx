import "@fontsource-variable/red-hat-display";
import { canManageHikCentral } from "@/lib/server/hikcentral-access";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { DashboardAppShell } from "@/components/dashboard/dashboard-app-shell";
import { InvoiceCreationProvider } from "@/components/dashboard/invoice-creation-access";
import { canCreateInvoice } from "@/lib/invoice-permissions";

// Dashboard pages depend on the current session and live module configuration.
export const dynamic = "force-dynamic";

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
    <DashboardAppShell dashboardsEnabled={process.env.MANAGEMENT_DASHBOARDS_ENABLED === "true"} session={session} showIntegrations={canManageHikCentral(session)}>
      <InvoiceCreationProvider allowed={canCreateInvoice(session.user)}>{children}</InvoiceCreationProvider>
    </DashboardAppShell>
  );
}
