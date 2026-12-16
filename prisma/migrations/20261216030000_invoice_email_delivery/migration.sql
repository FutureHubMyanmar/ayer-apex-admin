ALTER TABLE "Payment" ADD COLUMN "fromMobile" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Payment" SET "fromMobile" = true
WHERE "note" = 'Submitted from mobile app' OR "note" LIKE '% (submitted from mobile app)'
   OR "note" = 'DEMO: simulated payment from mobile app. No money moved.';

CREATE TABLE "InvoiceEmailDelivery" (
    "invoiceId" TEXT NOT NULL REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "paymentId" TEXT NOT NULL REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    PRIMARY KEY ("invoiceId", "userId")
);
CREATE INDEX "InvoiceEmailDelivery_status_nextAttemptAt_idx"
    ON "InvoiceEmailDelivery"("status", "nextAttemptAt");
