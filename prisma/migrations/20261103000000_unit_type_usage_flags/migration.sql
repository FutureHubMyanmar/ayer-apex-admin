-- Existing unit types remain residential unless explicitly classified.
ALTER TABLE "UnitType"
ADD COLUMN "isServiceApartment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "isOffice" BOOLEAN NOT NULL DEFAULT false;
