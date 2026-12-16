CREATE TABLE "RequestEmailDelivery" (
    "requestId" TEXT NOT NULL REFERENCES "MaintenanceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    PRIMARY KEY ("requestId", "userId")
);
CREATE INDEX "RequestEmailDelivery_status_nextAttemptAt_idx"
    ON "RequestEmailDelivery"("status", "nextAttemptAt");
