import { requireModuleSession } from "@/lib/server/session";
import { dashboardNavigation } from "@/lib/server/dashboard-builder/navigation";
import { DashboardWorkspace } from "./dashboards/workspace";
import ExecutiveReport from "./executive-report";

export default async function ExecutiveOverviewPage() {
  const session = await requireModuleSession("reports");
  const navigation = dashboardNavigation(session);
  const enabled = process.env.MANAGEMENT_DASHBOARDS_ENABLED === "true";
  if (!enabled || !navigation.access.system) {
    return <ExecutiveReport personal={enabled && navigation.access.personal} />;
  }
  return <DashboardWorkspace key={navigation.userId} id="system-executive" {...navigation} startEditing={false} />;
}
