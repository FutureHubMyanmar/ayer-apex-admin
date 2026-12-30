ALTER TABLE "PaymentType" ADD COLUMN "customFields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Payment" ADD COLUMN "paymentTypeId" TEXT REFERENCES "PaymentType"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "customValues" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "Payment_paymentTypeId_idx" ON "Payment"("paymentTypeId");
ALTER TABLE "RequestType" ADD COLUMN "customFields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "MaintenanceRequest" ADD COLUMN "requestTypeId" TEXT REFERENCES "RequestType"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "customValues" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "MaintenanceRequest_requestTypeId_idx" ON "MaintenanceRequest"("requestTypeId");
UPDATE "MaintenanceRequest" r SET "requestTypeId" = t.id FROM "RequestType" t WHERE r.category = t.name AND r.category <> 'VIP-Visitor';
