CREATE TABLE "VisitorEmailDelivery" (
    "passId" TEXT NOT NULL REFERENCES "VisitorPass"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    PRIMARY KEY ("passId", "userId")
);
CREATE INDEX "VisitorEmailDelivery_status_nextAttemptAt_idx"
    ON "VisitorEmailDelivery"("status", "nextAttemptAt");
