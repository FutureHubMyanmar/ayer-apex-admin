import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { canManageHikCentral } from "@/lib/server/hikcentral-access";
import { dashboardLinks, menuDashboards, visibleDashboardSources } from "@/lib/menu-dashboards";
import { MenuDashboardView } from "@/components/dashboard/menu-dashboard";
import { AmenityBookingCalendar } from "@/components/dashboard/amenity-booking-calendar";
import { VisitorDashboard } from "@/components/visitor/visitor-dashboard";

export default async function MenuDashboardPage({ params }: { params: { menu: string } }) {
  const config = Object.hasOwn(menuDashboards, params.menu) ? menuDashboards[params.menu] : undefined;
  if (!config) notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  const sources = visibleDashboardSources(config, session);
  if (params.menu === "amenities") return <AmenityBookingCalendar sources={sources} />;
  if (params.menu === "visitors") return <VisitorDashboard />;
  return <MenuDashboardView key={params.menu} menu={params.menu} config={{ ...config, links: dashboardLinks(config, canManageHikCentral(session)) }} sources={sources} />;
}
