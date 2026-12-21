-- Add missing roles only. Preserve existing permissions and account status.
BEGIN;
INSERT INTO "Role" ("id", "code", "name", "permissions", "updatedAt")
VALUES
  ('ayer-role-finance', 'ROL-AYER-FINANCE', 'Finance',
   '["billing","reports"]'::jsonb, CURRENT_TIMESTAMP),
  ('ayer-role-manager', 'ROL-AYER-MANAGER', 'Manager',
   '["property","residents","billing","maintenance","parking","visitors","amenities","communication","staff","documents","reports"]'::jsonb, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;

-- New users cannot sign in until an administrator sets a password and activates them.
INSERT INTO "User" ("id", "code", "name", "email", "roleId", "status", "password", "updatedAt")
SELECT 'ayer-user-' || lower(r."name"), 'USR-AYER-' || upper(r."name"),
       r."name", lower(r."name") || '@ayerapex.com', r."id", 'Pending', '!', CURRENT_TIMESTAMP
FROM "Role" r
WHERE r."name" IN ('Finance', 'Manager')
  AND NOT EXISTS (
    SELECT 1 FROM "User" u WHERE lower(u."email") = lower(r."name") || '@ayerapex.com'
  )
ON CONFLICT ("email") DO NOTHING;
COMMIT;
