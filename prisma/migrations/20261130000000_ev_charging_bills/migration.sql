CREATE TABLE "EvChargingBill" (
    "id" TEXT NOT NULL,
    "chargingNo" TEXT NOT NULL,
    "resident" BOOLEAN NOT NULL,
    "vehicleNo" TEXT NOT NULL,
    "chargerNo" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3),
    "energy" DECIMAL(14,3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EvChargingBill_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EvChargingBill_chargingNo_key" ON "EvChargingBill"("chargingNo");

-- Preserve the previous sample data; the original Setting remains untouched.
INSERT INTO "EvChargingBill" ("id", "chargingNo", "resident", "vehicleNo", "chargerNo", "startTime", "endTime", "energy", "amount", "status", "updatedAt")
SELECT 'legacy-' || (item->>'chargingNo'), item->>'chargingNo', (item->>'resident')::boolean,
       item->>'vehicleNo', item->>'chargerNo', (item->>'startTime')::timestamptz AT TIME ZONE 'UTC',
       (item->>'endTime')::timestamptz AT TIME ZONE 'UTC', (item->>'energy')::numeric,
       (item->>'amount')::numeric, item->>'status', CURRENT_TIMESTAMP
FROM "Setting" s CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(s."value"::jsonb) = 'array' THEN s."value"::jsonb ELSE '[]'::jsonb END) item
WHERE s."key" = 'evChargingDemoRecords'
ON CONFLICT ("chargingNo") DO NOTHING;
