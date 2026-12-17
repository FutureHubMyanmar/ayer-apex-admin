ALTER TABLE "VisitorApproval"
  ADD COLUMN "mobileInvitePassId" TEXT,
  ADD COLUMN "mobileQrSharedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "VisitorApproval_mobileInvitePassId_key" ON "VisitorApproval"("mobileInvitePassId");

ALTER TABLE "VisitorApproval"
  ADD CONSTRAINT "VisitorApproval_mobileInvitePassId_fkey"
  FOREIGN KEY ("mobileInvitePassId") REFERENCES "VisitorPass"("id") ON DELETE CASCADE ON UPDATE CASCADE;
