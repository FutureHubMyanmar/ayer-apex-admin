import { notFound } from "next/navigation";
import { DashboardWorkspace } from "../workspace";
import { requireSession } from "@/lib/server/session";
import { dashboardNavigation } from "@/lib/server/dashboard-builder/navigation";
import { canReadPersonalDashboard } from "@/lib/server/dashboard-builder/access";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") notFound();
  const session = await requireSession();
  const navigation = dashboardNavigation(session);
  if (params.id.startsWith("system-")) {
    if (!navigation.system.some(item => item.id === params.id)) notFound();
  } else {
    if (!navigation.access.personal) notFound();
    const dashboard = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true } });
    if (!dashboard || dashboard.archivedAt || !canReadPersonalDashboard(session, dashboard.ownerId)) notFound();
  }
  return <DashboardWorkspace key={navigation.userId + ":" + params.id} id={params.id}
    {...navigation} startEditing={searchParams.edit === "1"} />;
}
