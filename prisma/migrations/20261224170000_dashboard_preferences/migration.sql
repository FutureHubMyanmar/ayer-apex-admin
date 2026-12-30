CREATE TABLE "DashboardPreference" (
  "userId" TEXT NOT NULL,
  "defaultDashboardId" TEXT,
  CONSTRAINT "DashboardPreference_pkey" PRIMARY KEY ("userId"),
  CONSTRAINT "DashboardPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DashboardPreference_defaultDashboardId_fkey" FOREIGN KEY ("defaultDashboardId") REFERENCES "Dashboard"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
