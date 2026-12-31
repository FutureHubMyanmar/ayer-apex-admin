import { notFound, redirect } from "next/navigation";
import { DashboardLibrary } from "./library";
import { requireSession } from "@/lib/server/session";
import { dashboardHref } from "@/lib/dashboard-builder/permissions";
import { dashboardNavigation } from "@/lib/server/dashboard-builder/navigation";
import { prisma } from "@/lib/prisma";
import { builtInGroupAccess, dashboardBuiltInGroup } from "@/lib/server/dashboard-builder/groups";

export default async function DashboardLibraryPage(props: { searchParams: Promise<{ browse?: string }> }) {
  const searchParams = await props.searchParams;
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") notFound();
  const session = await requireSession();
  const navigation = await dashboardNavigation(session);
  const { access, system } = navigation;
  if (!access.view) notFound();
  const preference = access.personal ? await prisma.dashboardPreference.findUnique({
    where: { userId: session.user.id },
    include: { defaultDashboard: { select: { id: true, ownerId: true, archivedAt: true } } },
  }) : null;
  const dashboard = preference?.defaultDashboard;
  const group = dashboard ? dashboardBuiltInGroup(dashboard.id) : undefined;
  const permitted = !group || (await builtInGroupAccess(session))[group];
  const defaultId = dashboard && !dashboard.archivedAt && dashboard.ownerId === session.user.id && permitted ? dashboard.id : null;
  if (searchParams.browse !== "1" || !access.personal) {
    const target = defaultId ?? system[0]?.id;
    if (target) redirect(dashboardHref(target));
  }
  return <DashboardLibrary key={navigation.userId} {...navigation} defaultId={defaultId} />;
}
