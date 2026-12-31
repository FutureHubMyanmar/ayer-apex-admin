import { notFound } from "next/navigation";
import { requireSession } from "@/lib/server/session";
import { dashboardNavigation } from "@/lib/server/dashboard-builder/navigation";
import { GroupManagerPage } from "../group-manager";

export default async function DashboardGroupsPage() {
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") notFound();
  const session = await requireSession();
  const navigation = await dashboardNavigation(session);
  if (!navigation.access.share) notFound();
  return <GroupManagerPage userId={navigation.userId} />;
}
