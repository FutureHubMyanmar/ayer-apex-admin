ALTER TABLE "ParkingFee"
  ADD COLUMN "workOrderId" TEXT,
  ADD COLUMN "plateNumber" TEXT,
  ADD COLUMN "recordedBy" TEXT,
  ADD COLUMN "arrivedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "ParkingFee_workOrderId_key" ON "ParkingFee"("workOrderId");

ALTER TABLE "ParkingFee" ADD CONSTRAINT "ParkingFee_workOrderId_fkey"
  FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
