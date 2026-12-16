ALTER TABLE "InvoiceItem" ADD COLUMN "sourceKey" TEXT;
CREATE INDEX "InvoiceItem_sourceKey_idx" ON "InvoiceItem"("sourceKey");
