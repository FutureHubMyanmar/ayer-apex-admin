CREATE TABLE "VisitorDoorCredential" (
    "id" TEXT NOT NULL,
    "passId" TEXT,
    "serverOrigin" TEXT NOT NULL,
    "accessLevelId" INTEGER NOT NULL,
    "accessLevelName" TEXT NOT NULL,
    "visitorGroup" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "validTo" TIMESTAMP(3) NOT NULL,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appointmentId" TEXT,
    "visitorId" TEXT,
    "encryptedImage" TEXT,
    "imageContentType" TEXT,
    CONSTRAINT "VisitorDoorCredential_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "VisitorDoorCredential_passId_fkey" FOREIGN KEY ("passId")
        REFERENCES "VisitorPass"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "VisitorDoorCredential_passId_key" ON "VisitorDoorCredential"("passId");
CREATE INDEX "VisitorDoorCredential_status_nextAttemptAt_idx" ON "VisitorDoorCredential"("status", "nextAttemptAt");
CREATE INDEX "VisitorDoorCredential_validTo_idx" ON "VisitorDoorCredential"("validTo");
