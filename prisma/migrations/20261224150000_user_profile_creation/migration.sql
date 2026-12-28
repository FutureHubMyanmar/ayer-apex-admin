BEGIN;

ALTER TABLE "Resident" ADD COLUMN "userId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "Resident_userId_key" ON "Resident"("userId");
ALTER TABLE "Role" ADD COLUMN "profileKind" TEXT NOT NULL DEFAULT 'Automatic';

INSERT INTO "Role" ("id", "code", "name", "profileKind", "updatedAt") VALUES
  ('ayer-default-resident-role', 'ROL-AYER-RESIDENT', 'Resident', 'Resident', CURRENT_TIMESTAMP),
  ('ayer-default-employee-role', 'ROL-AYER-EMPLOYEE', 'Employee', 'Employee', CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;

-- Preserve the existing use of custom roles when creating subsequent accounts.
UPDATE "Role" r SET "profileKind" = 'Employee'
WHERE lower(r."name") NOT IN ('admin', 'super admin')
  AND (EXISTS (SELECT 1 FROM "StaffType" t WHERE lower(t."name") = lower(r."name"))
    OR EXISTS (SELECT 1 FROM "Staff" s LEFT JOIN "User" u ON u."id" = s."userId"
               WHERE (CASE WHEN s."userId" IS NULL THEN s."roleId" ELSE u."roleId" END) = r."id"))
  AND NOT EXISTS (SELECT 1 FROM "Resident" p WHERE p."roleId" = r."id");

UPDATE "Role" r SET "profileKind" = 'Resident'
WHERE r."profileKind" = 'Automatic' AND lower(r."name") NOT IN ('admin', 'super admin')
  AND EXISTS (SELECT 1 FROM "Resident" p WHERE p."roleId" = r."id")
  AND NOT EXISTS (SELECT 1 FROM "Staff" s LEFT JOIN "User" u ON u."id" = s."userId"
                  WHERE (CASE WHEN s."userId" IS NULL THEN s."roleId" ELSE u."roleId" END) = r."id");

COMMIT;
