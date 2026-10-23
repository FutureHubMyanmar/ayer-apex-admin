CREATE TABLE "DemoPaymentSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Created',
    "phone" TEXT,
    "otpHash" TEXT,
    "otpExpiresAt" TIMESTAMP(3),
    "otpRequestedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "paymentId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DemoPaymentSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DemoPaymentSession_tokenHash_key" ON "DemoPaymentSession"("tokenHash");
CREATE UNIQUE INDEX "DemoPaymentSession_paymentId_key" ON "DemoPaymentSession"("paymentId");
CREATE INDEX "DemoPaymentSession_residentId_createdAt_idx" ON "DemoPaymentSession"("residentId", "createdAt");
