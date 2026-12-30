import { HttpError } from "@/lib/server/session";

/** Keep unfinished dashboard endpoints unavailable until explicitly enabled. */
export function requireDashboardBuilderEnabled() {
  if (process.env.MANAGEMENT_DASHBOARDS_ENABLED !== "true") {
    throw new HttpError(404, "Not found");
  }
}
