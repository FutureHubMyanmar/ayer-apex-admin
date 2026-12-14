CREATE TABLE "StaffFcmToken" (
 "staffId" TEXT NOT NULL PRIMARY KEY,
 "token" TEXT NOT NULL,
 "platform" TEXT NOT NULL DEFAULT 'android',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StaffFcmToken_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "StaffFcmToken" ("staffId", "token", "platform", "createdAt", "updatedAt")
SELECT s."id", v."value"->>'token', COALESCE(NULLIF(v."value"->>'platform', ''), 'android'), v."updatedAt", v."updatedAt"
FROM "Setting" v JOIN "Staff" s ON v."key" = 'staff_fcm_' || s."id"
WHERE jsonb_typeof(v."value"->'token') = 'string' AND length(btrim(v."value"->>'token')) > 0;
CREATE TABLE "PushDelivery" (
 "id" TEXT NOT NULL PRIMARY KEY, "staffId" TEXT NOT NULL, "title" TEXT NOT NULL, "body" TEXT NOT NULL,
 "data" JSONB NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING', "attempts" INTEGER NOT NULL DEFAULT 0,
 "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "lockedAt" TIMESTAMP(3), "leaseToken" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMP(3)
);
CREATE INDEX "PushDelivery_status_nextAttemptAt_idx" ON "PushDelivery"("status", "nextAttemptAt");
