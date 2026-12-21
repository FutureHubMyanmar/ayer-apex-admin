ALTER TABLE "BookingBill"
  ADD COLUMN "hourlyRate" DECIMAL(14,2) CHECK ("hourlyRate" >= 0),
  ADD COLUMN "startAt" TIMESTAMP(3),
  ADD COLUMN "endAt" TIMESTAMP(3);
