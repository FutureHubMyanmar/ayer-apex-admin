ALTER TABLE "Facility" ADD COLUMN "bookingPrice" DECIMAL(14,2) CHECK ("bookingPrice" >= 0);
ALTER TABLE "Amenity" ADD COLUMN "bookingPrice" DECIMAL(14,2) CHECK ("bookingPrice" >= 0);
ALTER TABLE "AmenityBooking" ADD COLUMN "amenityId" TEXT REFERENCES "Amenity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "BookingBill" (
    "bookingId" TEXT PRIMARY KEY REFERENCES "AmenityBooking"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "code" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "BookingBill_code_key" ON "BookingBill"("code");
