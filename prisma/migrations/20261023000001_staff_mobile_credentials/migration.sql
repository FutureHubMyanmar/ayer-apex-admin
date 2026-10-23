-- Staff mobile login credentials and staff-targeted notifications.
ALTER TABLE "Staff" ADD COLUMN "mobilePassword" TEXT;
ALTER TABLE "Staff" ADD COLUMN "lastMobileLogin" TIMESTAMP(3);

ALTER TABLE "Notification" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Notification" ADD COLUMN "staffId" TEXT;
CREATE INDEX "Notification_staffId_readAt_idx" ON "Notification"("staffId", "readAt");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
