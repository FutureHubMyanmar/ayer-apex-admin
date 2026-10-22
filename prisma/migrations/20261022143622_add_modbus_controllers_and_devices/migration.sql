-- AlterTable
ALTER TABLE "ModbusCommandLog" ADD COLUMN     "requestId" TEXT;

-- AlterTable
ALTER TABLE "ModbusController" ADD COLUMN     "lastSeenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ModbusDevice" ADD COLUMN     "desiredState" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reportedState" BOOLEAN NOT NULL DEFAULT false;
