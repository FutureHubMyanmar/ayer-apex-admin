ALTER TABLE "VisitorDoorCredential"
    ALTER COLUMN "accessLevelId" DROP NOT NULL,
    ALTER COLUMN "accessLevelName" DROP NOT NULL,
    ALTER COLUMN "visitorGroup" DROP NOT NULL,
    ADD COLUMN "personOrgIndexCode" TEXT,
    ADD COLUMN "personCode" TEXT,
    ADD COLUMN "personCardNo" TEXT,
    ADD COLUMN "personId" TEXT;

CREATE UNIQUE INDEX "VisitorDoorCredential_serverOrigin_personCode_key" ON "VisitorDoorCredential"("serverOrigin", "personCode");
CREATE UNIQUE INDEX "VisitorDoorCredential_serverOrigin_personCardNo_key" ON "VisitorDoorCredential"("serverOrigin", "personCardNo");
