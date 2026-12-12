BEGIN;
-- Modbus support is retired. Matter peers must be commissioned afresh.
DROP TABLE "ModbusCommandLog";
DROP TABLE "ModbusDevice";
DROP TABLE "ModbusController";

CREATE TABLE "AquaraHub" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "model" TEXT NOT NULL DEFAULT 'Aqara Hub M3',
  "nodeId" TEXT UNIQUE,
  "condoUnitId" TEXT REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'Unpaired',
  "commissionedAt" TIMESTAMP(3),
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "AquaraDevice" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "hubId" TEXT NOT NULL REFERENCES "AquaraHub"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "condoUnitId" TEXT REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "icon" TEXT NOT NULL DEFAULT 'lightbulb',
  "endpointId" INTEGER NOT NULL CHECK ("endpointId" BETWEEN 1 AND 65535),
  "sourceName" TEXT,
  "parentEndpointId" INTEGER,
  "uniqueId" TEXT,
  "supportsOnOff" BOOLEAN NOT NULL DEFAULT FALSE,
  "available" BOOLEAN NOT NULL DEFAULT FALSE,
  "cooling" JSONB,
  "cooling16SceneId" TEXT REFERENCES "AquaraDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "desiredState" BOOLEAN,
  "reportedState" BOOLEAN,
  "status" TEXT NOT NULL DEFAULT 'Active',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  UNIQUE ("hubId", "endpointId")
);
CREATE INDEX "AquaraDevice_condoUnitId_idx" ON "AquaraDevice"("condoUnitId");
CREATE INDEX "AquaraDevice_cooling16SceneId_idx" ON "AquaraDevice"("cooling16SceneId");

CREATE TABLE "AquaraCommandLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "hubId" TEXT NOT NULL REFERENCES "AquaraHub"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "deviceId" TEXT REFERENCES "AquaraDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "deviceName" TEXT,
  "residentId" TEXT,
  "userId" TEXT,
  "requestId" TEXT,
  "requestKey" TEXT UNIQUE,
  "command" BOOLEAN,
  "coolingCommand" JSONB,
  "reportedCooling" JSONB,
  "result" TEXT NOT NULL DEFAULT 'pending',
  "errorMessage" TEXT,
  "reportedState" BOOLEAN,
  "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "AquaraCommandLog_one_command" CHECK (("command" IS NULL) <> ("coolingCommand" IS NULL))
);
CREATE INDEX "AquaraCommandLog_hubId_idx" ON "AquaraCommandLog"("hubId");
CREATE INDEX "AquaraCommandLog_deviceId_idx" ON "AquaraCommandLog"("deviceId");
CREATE INDEX "AquaraCommandLog_executedAt_idx" ON "AquaraCommandLog"("executedAt");
-- At most one command may be in flight per endpoint, across request retries.
CREATE UNIQUE INDEX "AquaraCommandLog_pending_device_idx" ON "AquaraCommandLog"("deviceId") WHERE "result" = 'pending';

COMMIT;
