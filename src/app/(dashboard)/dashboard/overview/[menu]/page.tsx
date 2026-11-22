import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { menuDashboards, visibleDashboardSources } from "@/lib/menu-dashboards";
import { MenuDashboardView } from "@/components/dashboard/menu-dashboard";

export default async function MenuDashboardPage({ params }: { params: { menu: string } }) {
  const config = Object.hasOwn(menuDashboards, params.menu) ? menuDashboards[params.menu] : undefined;
  if (!config) notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  return <MenuDashboardView key={params.menu} menu={params.menu} config={config} sources={visibleDashboardSources(config, session)} />;
}
