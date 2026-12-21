ALTER TABLE "Technician" ADD COLUMN "mobileStaffId" TEXT;

CREATE UNIQUE INDEX "Technician_mobileStaffId_key" ON "Technician"("mobileStaffId");

ALTER TABLE "Technician" ADD CONSTRAINT "Technician_mobileStaffId_fkey"
  FOREIGN KEY ("mobileStaffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
