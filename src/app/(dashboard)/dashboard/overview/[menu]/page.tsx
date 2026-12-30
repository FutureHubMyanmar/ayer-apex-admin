import { sectionPermission } from "@/lib/sidebar-menu";
import { BillingDashboard } from "@/components/dashboard/billing-dashboard";
import { billingOverview } from "@/lib/server/billing-overview";
import { ResidentDashboard } from "@/components/dashboard/resident-dashboard";
import { residentOverview } from "@/lib/server/resident-overview";
import { PropertyDashboard } from "@/components/dashboard/property-dashboard";
import { propertyOverview } from "@/lib/server/property-overview";
import { appDayjs } from "@/lib/date-time";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { menuDashboards, visibleDashboardSources } from "@/lib/menu-dashboards";
import { MenuDashboardView } from "@/components/dashboard/menu-dashboard";
import { AmenityBookingCalendar } from "@/components/dashboard/amenity-booking-calendar";
import { OperationsDashboard } from "@/components/dashboard/operations-dashboard";
import { operationsOverview } from "@/lib/server/operations-overview";
import { canReadServices } from "@/lib/service-permissions";

export default async function MenuDashboardPage(props: { params: Promise<{ menu: string }> }) {
  const params = await props.params;
  const config = Object.hasOwn(menuDashboards, params.menu) ? menuDashboards[params.menu] : undefined;
  if (!config) notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  const permission = sectionPermission("/dashboard/overview/" + params.menu);
  if (!permission || !session.user.permissions?.includes(permission)) notFound();
  if (params.menu === "developer-setting") redirect("/dashboard/developer-setting/api-endpoints");
  const sources = visibleDashboardSources(config, session);
  if (params.menu === "billing") {
    const now = appDayjs();
    const dates = { start: now.startOf("month").format("YYYY-MM-DD"), end: now.format("YYYY-MM-DD") };
    const initial = await billingOverview(session, dates);
    return <BillingDashboard initial={initial} dates={dates} />;
  }
  if (params.menu === "residents") {
    const now = appDayjs();
    const dates = { start: now.startOf("month").format("YYYY-MM-DD"), end: now.format("YYYY-MM-DD") };
    const initial = await residentOverview(session, dates);
    return <ResidentDashboard initial={initial} dates={dates} />;
  }
  if (params.menu === "property" && sources.some(s => s.id === "units")) {
    const now = appDayjs();
    const dates = { start: now.startOf("month").format("YYYY-MM-DD"), end: now.format("YYYY-MM-DD") };
    const initial = await propertyOverview(session, dates);
    return <PropertyDashboard initial={initial} dates={dates} />;
  }
  if (params.menu === "amenities") return <AmenityBookingCalendar sources={sources} />;
  if (params.menu === "visitors" || (params.menu === "maintenance" && canReadServices(session))) {
    const now = appDayjs();
    const dates = {start: now.startOf("month").format("YYYY-MM-DD"), end: now.format("YYYY-MM-DD")};
    const initial = await operationsOverview(session, params.menu, dates, now);
    return <OperationsDashboard key={params.menu} dates={dates} initial={initial} />;
  }
  return <MenuDashboardView key={params.menu} menu={params.menu} config={config} sources={sources} />;
}
