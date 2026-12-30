import { notFound } from "next/navigation";
import { DashboardWorkspace } from "../workspace";
import { requireSession } from "@/lib/server/session";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { systemDashboards } from "@/lib/server/dashboard-builder/system";
import { canReadPersonalDashboard } from "@/lib/server/dashboard-builder/access";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") notFound();
  const session = await requireSession();
  const access = dashboardAccess(session);
  const system = access.system ? systemDashboards.map(({ id, name }) => ({ id, name })) : [];
  if (params.id.startsWith("system-")) {
    if (!system.some(item => item.id === params.id)) notFound();
  } else {
    if (!access.personal) notFound();
    const dashboard = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true } });
    if (!dashboard || dashboard.archivedAt || !canReadPersonalDashboard(session, dashboard.ownerId)) notFound();
  }
  const scope = session.user.id + ":" + [...(session.user.permissions ?? [])].sort().join(",");
  return <DashboardWorkspace key={scope + ":" + params.id} id={params.id} userId={scope}
    system={system} access={access} startEditing={searchParams.edit === "1"} />;
}
