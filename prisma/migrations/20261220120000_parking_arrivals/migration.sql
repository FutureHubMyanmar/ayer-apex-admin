BEGIN;
LOCK TABLE vip_visitor, "VisitorImageImport", "WorkOrder", "Notification" IN ACCESS EXCLUSIVE MODE;
CREATE TABLE "ParkingArrival" (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  "plateNumber" TEXT NOT NULL, "arrivedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  path TEXT NOT NULL UNIQUE, "fileName" TEXT, "imageBase64" TEXT,
  "legacyVisit" JSONB
);
ALTER TABLE "WorkOrder" ADD COLUMN "parkingId" TEXT UNIQUE REFERENCES "ParkingArrival"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT parking_task_source CHECK ("parkingId" IS NULL OR ("requestId" IS NULL AND "vipId" IS NULL));
ALTER TABLE "Notification" ADD COLUMN "parkingId" TEXT REFERENCES "ParkingArrival"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT parking_notification_source CHECK ("parkingId" IS NULL OR ("requestId" IS NULL AND "vipId" IS NULL));
CREATE INDEX "Notification_parkingId_idx" ON "Notification"("parkingId");

-- Move only one-to-one camera events. Never split a shared visitor or lose an image.
INSERT INTO "ParkingArrival" (id, code, "plateNumber", "arrivedAt", "createdAt", path, "fileName", "imageBase64", "legacyVisit")
SELECT v.id, v.code, coalesce(nullif(trim(split_part(i."fileName",'_',1)),''), ''),
  v.registered_at, v."createdAt", i.path, i."fileName", i."imageBase64", to_jsonb(v)
FROM vip_visitor v JOIN "WorkOrder" w ON w."vipId"=v.id
JOIN "VisitorImageImport" i ON i."requestId"=v.id
WHERE w.location='Parking' AND w.category='VIP-Visitor';

UPDATE "WorkOrder" w SET "parkingId"=p.id, "vipId"=NULL, category='Parking'
FROM "ParkingArrival" p WHERE w."vipId"=p.id AND w.location='Parking';
UPDATE "Notification" n SET "parkingId"=p.id, "vipId"=NULL
FROM "ParkingArrival" p WHERE n."vipId"=p.id;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "WorkOrder" WHERE location='Parking' AND "vipId" IS NOT NULL) THEN
    RAISE EXCEPTION 'Parking task without a camera image. Review before migrating.';
  END IF;
END $$;
-- Images are now owned by ParkingArrival. The RESTRICT FK also protects shared visits.
DELETE FROM vip_visitor v USING "ParkingArrival" p WHERE p.id=v.id;
COMMIT;
