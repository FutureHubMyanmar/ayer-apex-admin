-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "maintenanceFeeId" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "receiptId" TEXT,
ADD COLUMN     "utilityBillId" TEXT;

-- AlterTable
ALTER TABLE "Resident" ADD COLUMN     "appPassword" TEXT,
ADD COLUMN     "lastAppLogin" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_maintenanceFeeId_fkey" FOREIGN KEY ("maintenanceFeeId") REFERENCES "MaintenanceFee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_utilityBillId_fkey" FOREIGN KEY ("utilityBillId") REFERENCES "UtilityBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "StoredFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

