import { menuDashboards } from "@/lib/menu-dashboards";
import { nativeSources } from "@/lib/native-modules";
import { visitorResourcePaths } from "./visitor-styled-resources";

const lists: Record<string, string> = {
  amenities: "/dashboard/amenities",
  panoramas: "/dashboard/3d-view/tours",
  "parking-slots": "/dashboard/parking/slots",
  "parking-fees": "/dashboard/parking/fees",
  visitors: "/dashboard/visitors/history",
  "visitor-passes": "/dashboard/visitors/registration",
};

export function resourceListHref(resource: string, fallback: string) {
  const path = lists[resource] ?? visitorResourcePaths[resource]?.list ?? nativeSources[resource]?.path;
  if (path) return path;
  const source = Object.values(menuDashboards).flatMap(menu => menu.sources)
    .find(entry => entry.id === resource);
  return source?.href ?? fallback;
}
