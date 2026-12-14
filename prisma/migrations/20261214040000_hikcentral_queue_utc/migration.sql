ALTER TABLE "VisitorDoorCredential"
    ALTER COLUMN "nextAttemptAt" SET DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),
    ALTER COLUMN "vehicleNextAttemptAt" SET DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC');

UPDATE "VisitorDoorCredential"
SET "nextAttemptAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
WHERE "status" IN ('Pending', 'Creating', 'Reserved', 'Ready', 'Review')
  AND "nextAttemptAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + INTERVAL '2 minutes';

UPDATE "VisitorDoorCredential"
SET "vehicleNextAttemptAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
WHERE "vehicleNextAttemptAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + INTERVAL '2 minutes';
