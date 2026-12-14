ALTER TABLE "VisitorPass" ADD COLUMN "invitedByResidentId" TEXT;
CREATE INDEX "VisitorPass_invitedByResidentId_idx" ON "VisitorPass"("invitedByResidentId");
ALTER TABLE "VisitorPass" ADD CONSTRAINT "VisitorPass_invitedByResidentId_fkey"
    FOREIGN KEY ("invitedByResidentId") REFERENCES "Resident"("id") ON DELETE SET NULL ON UPDATE CASCADE;
