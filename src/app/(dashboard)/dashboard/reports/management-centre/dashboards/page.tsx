import { notFound, redirect } from "next/navigation";
import { DashboardLibrary } from "./workspace";
import { requireSession } from "@/lib/server/session";
import { dashboardAccess, dashboardPath } from "@/lib/dashboard-builder/permissions";
import { systemDashboards } from "@/lib/server/dashboard-builder/system";
import { prisma } from "@/lib/prisma";

export default async function DashboardLibraryPage(props: { searchParams: Promise<{ browse?: string }> }) {
  const searchParams = await props.searchParams;
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") notFound();
  const session = await requireSession();
  const access = dashboardAccess(session);
  if (!access.view) notFound();
  const preference = access.personal ? await prisma.dashboardPreference.findUnique({
    where: { userId: session.user.id },
    include: { defaultDashboard: { select: { id: true, ownerId: true, archivedAt: true } } },
  }) : null;
  const dashboard = preference?.defaultDashboard;
  const defaultId = dashboard && !dashboard.archivedAt && dashboard.ownerId === session.user.id ? dashboard.id : null;
  const system = access.system ? systemDashboards.map(({ id, name }) => ({ id, name })) : [];
  if (searchParams.browse !== "1" || !access.personal) {
    const target = defaultId ?? system[0]?.id;
    if (target) redirect(dashboardPath + "/" + target);
  }
  const scope = session.user.id + ":" + [...(session.user.permissions ?? [])].sort().join(",");
  return <DashboardLibrary key={scope} userId={scope} system={system} access={access} defaultId={defaultId} />;
}
