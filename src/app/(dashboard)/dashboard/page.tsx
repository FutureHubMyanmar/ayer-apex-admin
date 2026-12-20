import { requireSession } from "@/lib/server/session";
import { executiveOverview } from "@/lib/server/executive-overview";
import { appDayjs } from "@/lib/date-time";
import ExecutiveDashboard from "./ExecutiveDashboard";

export default async function DashboardPage() {
  const session = await requireSession();
  const now = appDayjs();
  const dates = { start: now.startOf("month").format("YYYY-MM-DD"), end: now.format("YYYY-MM-DD") };
  const initial = await executiveOverview(session, dates, now).catch(error => {
    console.error("Dashboard overview failed", error);
    return undefined;
  });
  return <ExecutiveDashboard dates={dates} initial={initial} />;
}
