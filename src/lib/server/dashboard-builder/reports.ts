import { createHash } from "node:crypto";
import type { Session } from "next-auth";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { canReadDashboardSource } from "./data";
import { reportConfigs } from "./configs";

export function personalReportDashboards(session: Session) {
  if (!dashboardAccess(session).create) return [];
  const ownerId = session.user.id;
  const suffix = createHash("sha256").update(ownerId).digest("hex").slice(0, 32);
  return Object.entries(reportConfigs)
    .filter(([, config]) => config.widgets.every(w => !("sourceKey" in w) || canReadDashboardSource(session, w.sourceKey)))
    .map(([key, config]) => ({ id: "report-" + key + "-" + suffix, ownerId, name: config.name, config }));
}
