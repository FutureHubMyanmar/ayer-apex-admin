CREATE TYPE "VipIdentityType" AS ENUM ('FACE', 'ALPR');
CREATE TABLE "VipIdentity" (
    "id" TEXT PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "type" "VipIdentityType" NOT NULL,
    "identifier" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "VipIdentity_type_identifier_key" ON "VipIdentity"("type","identifier");
ALTER TABLE "MaintenanceRequest" ADD COLUMN "vipIdentityId" TEXT REFERENCES "VipIdentity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "MaintenanceRequest_vipIdentityId_idx" ON "MaintenanceRequest"("vipIdentityId");
