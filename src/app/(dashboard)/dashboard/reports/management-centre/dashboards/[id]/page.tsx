import { notFound } from "next/navigation";
import { DashboardWorkspace } from "../workspace";
import { requireSession } from "@/lib/server/session";
import { dashboardNavigation } from "@/lib/server/dashboard-builder/navigation";
import { canReadPersonalDashboard } from "@/lib/server/dashboard-builder/access";
import { builtInGroupAccess, canReadGroupedDashboard, dashboardBuiltInGroup } from "@/lib/server/dashboard-builder/groups";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") notFound();
  const session = await requireSession();
  const navigation = await dashboardNavigation(session);
  const group = dashboardBuiltInGroup(params.id);
  if (group && !(await builtInGroupAccess(session))[group] &&
    !(params.id.startsWith("report-") && await canReadGroupedDashboard(session, params.id))) notFound();
  if (params.id.startsWith("system-")) {
    if (!navigation.system.some(item => item.id === params.id)) notFound();
  } else {
    const dashboard = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true, published: true } });
    if (!dashboard || dashboard.archivedAt || !(canReadPersonalDashboard(session, dashboard.ownerId) || await canReadGroupedDashboard(session, params.id))) notFound();
  }
  return <DashboardWorkspace key={navigation.userId + ":" + params.id} id={params.id}
    {...navigation} startEditing={searchParams.edit === "1"} />;
}
