-- CreateTable
CREATE TABLE "ModbusController" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 502,
    "unitId" INTEGER NOT NULL DEFAULT 1,
    "condoUnitId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModbusController_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModbusDevice" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "controllerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'lightbulb',
    "coilAddress" INTEGER NOT NULL,
    "state" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModbusDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModbusCommandLog" (
    "id" TEXT NOT NULL,
    "controllerId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "residentId" TEXT,
    "command" BOOLEAN NOT NULL,
    "result" TEXT NOT NULL DEFAULT 'pending',
    "errorMessage" TEXT,
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModbusCommandLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModbusController_code_key" ON "ModbusController"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ModbusDevice_code_key" ON "ModbusDevice"("code");

-- CreateIndex
CREATE INDEX "ModbusCommandLog_controllerId_idx" ON "ModbusCommandLog"("controllerId");

-- CreateIndex
CREATE INDEX "ModbusCommandLog_deviceId_idx" ON "ModbusCommandLog"("deviceId");

-- CreateIndex
CREATE INDEX "ModbusCommandLog_executedAt_idx" ON "ModbusCommandLog"("executedAt");

-- AddForeignKey
ALTER TABLE "ModbusController" ADD CONSTRAINT "ModbusController_condoUnitId_fkey" FOREIGN KEY ("condoUnitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModbusDevice" ADD CONSTRAINT "ModbusDevice_controllerId_fkey" FOREIGN KEY ("controllerId") REFERENCES "ModbusController"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModbusCommandLog" ADD CONSTRAINT "ModbusCommandLog_controllerId_fkey" FOREIGN KEY ("controllerId") REFERENCES "ModbusController"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModbusCommandLog" ADD CONSTRAINT "ModbusCommandLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "ModbusDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
