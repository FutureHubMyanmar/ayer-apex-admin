-- Preserve existing personal editors. Only administrators get system views by default.
UPDATE "Role"
SET "permissions" = (
  SELECT jsonb_agg(DISTINCT item)
  FROM jsonb_array_elements(
    "permissions" || '["dashboard.view","dashboard.my.view"]'::jsonb ||
    CASE WHEN "name" IN ('Super Admin', 'Admin')
      THEN '["dashboard.system.view"]'::jsonb ELSE '[]'::jsonb END
  ) AS item
), "updatedAt" = CURRENT_TIMESTAMP
WHERE "status" = 'Active' AND jsonb_typeof("permissions") = 'array'
  AND "permissions" @> '["reports"]'::jsonb
  AND ("name" IN ('Super Admin', 'Admin') OR "permissions" ?| ARRAY['dashboard.create', 'dashboard.editAny']);
