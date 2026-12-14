ALTER TABLE "VisitorDoorCredential"
    ADD COLUMN "personVehicleId" TEXT,
    ADD COLUMN "personVehiclePlate" TEXT,
    ADD COLUMN "personVehicleGroupId" TEXT,
    ADD COLUMN "vehicleSyncPending" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "vehicleNextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "VisitorDoorCredential_vehicleSync_pending_idx"
    ON "VisitorDoorCredential"("vehicleSyncPending", "vehicleNextAttemptAt");
