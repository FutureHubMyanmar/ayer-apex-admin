CREATE TABLE "Dashboard" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "config" JSONB NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Dashboard_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Dashboard_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "Dashboard_ownerId_archivedAt_idx" ON "Dashboard"("ownerId", "archivedAt");

UPDATE "Role"
SET "permissions" = (
  SELECT jsonb_agg(DISTINCT permission)
  FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof("permissions") = 'array' THEN "permissions" ELSE '[]'::jsonb END
    || '["dashboard.create","dashboard.editAny","dashboard.share","dashboard.publish","dashboard.archive","dashboard.export","dashboard.sources","dashboard.schedule","dashboard.alerts","dashboard.templates","dashboard.audit"]'::jsonb
  ) AS permission
)
WHERE "name" IN ('Super Admin', 'Admin')
  AND "status" = 'Active'
  AND jsonb_typeof("permissions") = 'array'
  AND "permissions" @> '["reports"]'::jsonb;
