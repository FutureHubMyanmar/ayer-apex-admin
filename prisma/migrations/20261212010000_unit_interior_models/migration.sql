ALTER TABLE "StoredFile" ADD COLUMN "isUnitInteriorModel" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Unit" ADD COLUMN "interiorModelFileId" TEXT;

CREATE INDEX "Unit_interiorModelFileId_idx" ON "Unit"("interiorModelFileId");

ALTER TABLE "Unit" ADD CONSTRAINT "Unit_interiorModelFileId_fkey"
  FOREIGN KEY ("interiorModelFileId") REFERENCES "StoredFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
