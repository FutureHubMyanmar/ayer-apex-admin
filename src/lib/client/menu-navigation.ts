import { menuSpecs } from "@/lib/menu-list-specs";
import { menuQueries } from "./menu-page";
import { reportQuery } from "./report-page";
import { propertyQueries, unitDirectoryQuery } from "./property-page";
import type { QueryClient } from "@tanstack/react-query";
import type { Session } from "next-auth";
import { appDayjs } from "@/lib/date-time";
import { menuDashboards, visibleDashboardSources, vipVisitor } from "@/lib/menu-dashboards";
import { canReadServices } from "@/lib/service-permissions";
import { api } from "./api";
import { menuSummary } from "./menu-summary";
import { resourceListQuery } from "./use-resource";

// Run only on a normal navigation click. The destination uses the same query
// keys, so it can join an in-flight read or use an already fresh result.
export function loadMenuData(client: QueryClient, session: Session | null, href: string, lang = "en") {
  if (!session?.user.active) return;
  const read = (queryKey: unknown[], url: string) =>
    void client.prefetchQuery({ queryKey, queryFn: () => api(url), retry: false });
  const list = (resource: string, params?: Record<string, string>) =>
    void client.prefetchQuery({ ...resourceListQuery(resource, params), retry: false });

  function prefetchPage(resource: string) {
    const queries = menuQueries(resource, resource === "staff"
      ? { page: 1, lang, sort: { key: "name", direction: "asc" } }
      : resource === "visitors" ? { page: 1, lang }
      : resource === "visitor-approvals" ? { page: 1, filters: { status: "All" } }
      : resource === "work-orders"
      ? { page: 1, filters: { status: "Pending" } }
      : resource === "internet-bills" || resource === "entertainment-bills"
        ? { page: 1, size: 10, sort: { key: "dueDate", direction: "desc" } }
        : { page: 1 });
    if (menuSpecs[resource].meta.length) void client.prefetchQuery({ ...queries.metadata, retry: false });
    if (!["utility-bills", "preventive-tasks"].includes(resource)) {
      void client.prefetchQuery({ ...queries.page, retry: false });
    }
  }
  if (href === "/dashboard") return read(["dashboard"], "/api/dashboard");
  const [, , section, page] = href.split("/");
  if (section === "overview") {
    if (!Object.hasOwn(menuDashboards, page)) return;
    const target = menuDashboards[page];
    const sources = visibleDashboardSources(target, session);
    if (!sources.length) return;
    if (page === "amenities") {
      const month = appDayjs().format("YYYY-MM");
      return read(["amenity-calendar", month], "/api/amenity-calendar?month=" + month);
    }
    const focus = sources.find(source => source.id === target.focus) ?? sources[0];
    for (const { url } of sources) {
      void client.prefetchQuery({
        queryKey: ["menu-summary", url], queryFn: () => menuSummary(url), staleTime: 60_000, retry: false,
      });
    }
    void client.prefetchQuery({
      queryKey: ["menu-summary", focus.url, "trend"], queryFn: () => menuSummary(focus.url, true),
      staleTime: 60_000, retry: false,
    });
    if (page === "property" || page === "residents") {
      const resource = page === "property" ? "units" : "residents";
      if (sources.some(source => source.id === resource)) {
        if (resource === "units") void client.prefetchQuery({ ...unitDirectoryQuery, retry: false });
        else void client.prefetchQuery({ ...menuQueries("residents", { page: 1, size: 100, scope: "directory" }).page, retry: false });
      }
    }
    if (page === "visitors") {
      read(["visitor-dashboard", "active-passes"], "/api/visitor-dashboard");
      list("visitor-approvals", { status: "Pending", take: "1" });
    }
    return;
  }

  if (href === vipVisitor.href && canReadServices(session)) {
    return read(["maintenance-requests", "vip-page", { q: "", start: "", end: "" }, 1],
      "/api/vip-requests?q=&start=&end=&page=1&size=5");
  }
  if (href === "/dashboard/visitors/registration") {
    prefetchPage("visitor-passes");
    return read(["visitor-registration", "summary"], "/api/visitor-dashboard/registration");
  }
  if (href === "/dashboard/visitors/history") return prefetchPage("visitors");
  if (href === "/dashboard/master-setting/electricity-meter") {
    return read(["settings", "electricity-meter"], "/api/settings/electricity-meter");
  }
  if (href === "/dashboard/billing/ev-charging") {
    read(["ev-charging", "metadata"], "/api/ev-charging?metadata=1");
    return read(["ev-charging", "list", "page=1"], "/api/ev-charging?page=1");
  }
  const source = Object.values(menuDashboards)
    .flatMap(menu => visibleDashboardSources(menu, session))
    .find(item => item.href === href);
  if (!source || !source.url.startsWith("/api/resources/")) return;
  if (section === "reports") return void client.prefetchQuery({ ...reportQuery(page), retry: false });
  if (["buildings", "floors", "units", "facilities"].includes(source.id)) {
    const queries = propertyQueries(source.id);
    void client.prefetchQuery({ ...queries.metadata, retry: false });
    void client.prefetchQuery({ ...queries.page, retry: false });
    return;
  }
  if (Object.hasOwn(menuSpecs, source.id)) return prefetchPage(source.id);
  list(source.id);

}
