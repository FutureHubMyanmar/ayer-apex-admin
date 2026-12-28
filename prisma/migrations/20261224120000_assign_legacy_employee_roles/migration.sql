BEGIN;

-- A linked employee signs in with the role on User. Standalone employees use Staff.roleId.
-- Original demo assignments are identifiable by both their employee and role fixture codes.
CREATE TEMP TABLE employee_role_backfill ON COMMIT DROP AS
SELECT s."id" AS staff_id, s."userId" AS user_id, t."id" AS type_id, t."name" AS role_name,
       current_role_row."id" AS previous_role_id
FROM "Staff" s
JOIN "StaffType" t ON t."id" = s."staffTypeId" AND t."status" = 'Active'
LEFT JOIN "User" u ON u."id" = s."userId"
LEFT JOIN "Role" current_role_row ON current_role_row."id" =
  CASE WHEN s."userId" IS NULL THEN s."roleId" ELSE u."roleId" END
WHERE current_role_row."id" IS NULL
   OR (s."code" IN ('DEMO-DIR-EMP-01', 'DEMO-DIR-EMP-02', 'DEMO-DIR-EMP-03',
                    'DEMO-DIR-EMP-04', 'DEMO-DIR-EMP-05', 'DEMO-DIR-EMP-06')
       AND (current_role_row."code", current_role_row."name") IN
           (('DEMO-DIR-ROLE-02', 'Demo Front Desk'), ('DEMO-DIR-ROLE-03', 'Demo Employee')));

INSERT INTO "Role" ("id", "code", "name", "updatedAt")
SELECT DISTINCT 'legacy-staff-role-' || type_id, 'ROL-TYPE-' || type_id, role_name, CURRENT_TIMESTAMP
FROM employee_role_backfill
ON CONFLICT ("name") DO NOTHING;

UPDATE "User" u
SET "roleId" = r."id", "updatedAt" = CURRENT_TIMESTAMP
FROM employee_role_backfill b JOIN "Role" r ON r."name" = b.role_name
WHERE u."id" = b.user_id AND u."roleId" IS NOT DISTINCT FROM b.previous_role_id;

UPDATE "Staff" s
SET "roleId" = r."id", "updatedAt" = CURRENT_TIMESTAMP
FROM employee_role_backfill b JOIN "Role" r ON r."name" = b.role_name
WHERE b.user_id IS NULL AND s."id" = b.staff_id AND s."userId" IS NULL
  AND s."roleId" IS NOT DISTINCT FROM b.previous_role_id;

COMMIT;
