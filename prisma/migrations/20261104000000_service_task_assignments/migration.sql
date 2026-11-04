ALTER TABLE "MaintenanceRequest" ADD COLUMN "approvedAt" TIMESTAMP(3), ADD COLUMN "categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "WorkOrder"
  ADD COLUMN "requestId" TEXT,
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Other',
  ADD COLUMN "staffId" TEXT,
  ADD COLUMN "department" TEXT,
  ADD COLUMN "followUpOfId" TEXT,
  ADD COLUMN "complaintReason" TEXT;
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MaintenanceRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_followUpOfId_fkey" FOREIGN KEY ("followUpOfId") REFERENCES "WorkOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "WorkOrder_requestId_idx" ON "WorkOrder"("requestId");
CREATE INDEX "WorkOrder_staffId_idx" ON "WorkOrder"("staffId");
CREATE INDEX "WorkOrder_followUpOfId_idx" ON "WorkOrder"("followUpOfId");

-- Preserve pre-existing approvals and assignments as the first task in their history.
UPDATE "MaintenanceRequest" SET "categories" = ARRAY["category"];
UPDATE "MaintenanceRequest" SET "approvedAt" = "createdAt"
WHERE "status" IN ('Open', 'In Progress', 'Completed') OR "staffId" IS NOT NULL OR "technicianId" IS NOT NULL;
INSERT INTO "WorkOrder" ("id", "code", "requestId", "task", "location", "category", "staffId", "technicianId", "priority", "date", "status", "cost", "createdAt", "updatedAt")
SELECT 'legacy-task-' || r."id", 'LEGACY-WO-' || r."code", r."id", r."description", COALESCE(u."unitNumber", 'Common area'), r."category", r."staffId", r."technicianId", r."priority", r."date",
  CASE WHEN r."status" = 'Open' THEN 'Pending' ELSE r."status" END, r."cost", r."createdAt", r."updatedAt"
FROM "MaintenanceRequest" r LEFT JOIN "Unit" u ON u."id" = r."unitId" WHERE r."approvedAt" IS NOT NULL;
UPDATE "MaintenanceRequest" SET "status" = 'Pending' WHERE "status" = 'Open';
