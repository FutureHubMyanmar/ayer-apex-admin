BEGIN;

CREATE TABLE "WorkOrderAssignee" (
  "workOrderId" TEXT NOT NULL,
  "staffId" TEXT NOT NULL,
  CONSTRAINT "WorkOrderAssignee_pkey" PRIMARY KEY ("workOrderId", "staffId"),
  CONSTRAINT "WorkOrderAssignee_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "WorkOrderAssignee_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "WorkOrderAssignee_staffId_idx" ON "WorkOrderAssignee"("staffId");

INSERT INTO "WorkOrderAssignee" ("workOrderId", "staffId")
SELECT "id", "staffId" FROM "WorkOrder" WHERE "staffId" IS NOT NULL;

COMMIT;
