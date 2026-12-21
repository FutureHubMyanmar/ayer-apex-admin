ALTER TABLE "AmenityBooking" ADD COLUMN "amount" DECIMAL(14,2)
    CHECK ("amount" >= 0);
