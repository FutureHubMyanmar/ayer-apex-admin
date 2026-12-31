import { requireModuleSession } from "@/lib/server/session";
import { dashboardNavigation } from "@/lib/server/dashboard-builder/navigation";
import { DashboardWorkspace } from "./dashboards/workspace";
import ExecutiveReport from "./executive-report";
import { notFound, redirect } from "next/navigation";
import { dashboardHref, dashboardPath } from "@/lib/dashboard-builder/permissions";
import { visibleDashboardGroups } from "@/lib/server/dashboard-builder/groups";
import { prisma } from "@/lib/prisma";

export default async function ExecutiveOverviewPage() {
  const session = await requireModuleSession("reports");
  const navigation = await dashboardNavigation(session);
  const enabled = process.env.MANAGEMENT_DASHBOARDS_ENABLED === "true";
  if (!enabled) {
    return <ExecutiveReport personal={enabled && navigation.access.personal} />;
  }
  if (!navigation.access.view) notFound();
  if (!navigation.system.some(item => item.id === "system-executive")) {
    if (navigation.system.length) redirect(dashboardHref(navigation.system[0].id));
    if (navigation.access.personal) redirect(dashboardPath + "?browse=1");
    const groups = await visibleDashboardGroups(session);
    const ids = groups.flatMap(group => group.dashboards);
    const available = await prisma.dashboard.findFirst({ where: { id: { in: ids }, archivedAt: null }, select: { id: true } });
    if (available) redirect(dashboardHref(available.id));
    notFound();
  }
  return <DashboardWorkspace key={navigation.userId} id="system-executive" {...navigation} startEditing={false} />;
}
