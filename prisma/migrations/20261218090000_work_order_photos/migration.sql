CREATE TABLE "WorkOrderPhoto" (
  "workOrderId" TEXT NOT NULL REFERENCES "WorkOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "stage" TEXT NOT NULL CHECK ("stage" IN ('before_image', 'after_image')),
  "data" BYTEA NOT NULL,
  "uploadedBy" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("workOrderId", "stage")
);
