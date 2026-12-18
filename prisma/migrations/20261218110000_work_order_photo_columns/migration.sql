BEGIN;
-- Never discard uploads from an earlier deployment.
LOCK TABLE "WorkOrderPhoto" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "WorkOrderPhoto") THEN
    RAISE EXCEPTION 'Existing task photos found. Preserve them before switching storage.';
  END IF;
END $$;
ALTER TABLE "WorkOrder" ADD COLUMN IF NOT EXISTS "startPhoto" BYTEA,
                        ADD COLUMN IF NOT EXISTS "completionPhoto" BYTEA;
DROP TABLE "WorkOrderPhoto";
COMMIT;
