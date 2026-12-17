CREATE TABLE "ResidentDoorCredential" (
  "id" TEXT PRIMARY KEY,
  "residentId" TEXT UNIQUE REFERENCES "Resident"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "serverOrigin" TEXT NOT NULL,
  "orgIndexCode" TEXT NOT NULL,
  "personCode" TEXT NOT NULL UNIQUE,
  "cardNo" TEXT NOT NULL UNIQUE,
  "personId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'Pending',
  "nextAttemptAt" TIMESTAMP(3) NOT NULL,
  "validFrom" TIMESTAMP(3) NOT NULL,
  "validTo" TIMESTAMP(3) NOT NULL,
  "encryptedImage" TEXT,
  "imageContentType" TEXT
);
CREATE INDEX "ResidentDoorCredential_status_nextAttemptAt_idx"
  ON "ResidentDoorCredential"("status", "nextAttemptAt");
