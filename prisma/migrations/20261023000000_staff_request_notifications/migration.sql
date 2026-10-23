-- Link an application User account to one Staff profile.
ALTER TABLE "Staff" ADD COLUMN "userId" TEXT;
CREATE UNIQUE INDEX "Staff_userId_key" ON "Staff"("userId");
ALTER TABLE "Staff" ADD CONSTRAINT "Staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Assign maintenance requests directly to Staff accounts.
ALTER TABLE "MaintenanceRequest" ADD COLUMN "staffId" TEXT;
ALTER TABLE "MaintenanceRequest" ADD CONSTRAINT "MaintenanceRequest_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "MaintenanceRequest_staffId_idx" ON "MaintenanceRequest"("staffId");

-- In-app notifications, delivered by polling for now.
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'REQUEST_ASSIGNED',
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Notification_code_key" ON "Notification"("code");
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
CREATE INDEX "Notification_requestId_idx" ON "Notification"("requestId");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MaintenanceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
