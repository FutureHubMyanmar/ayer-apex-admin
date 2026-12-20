BEGIN;
LOCK TABLE "MaintenanceRequest", vip_visitor, "VisitorImageImport", "WorkOrder", "Notification" IN ACCESS EXCLUSIVE MODE;

-- Keep historical maintenance rows (including email delivery history) intact.
-- New VIP visits use their own id. Existing mobile links keep the same value.
DROP TRIGGER IF EXISTS sync_vip_visitor ON "MaintenanceRequest";
DROP TRIGGER IF EXISTS set_vip_visitor_code ON "MaintenanceRequest";
ALTER TABLE vip_visitor DROP CONSTRAINT vip_visitor_request_id_fkey;
ALTER TABLE vip_visitor RENAME COLUMN request_id TO id;
ALTER TABLE vip_visitor ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "staffId" TEXT, ADD COLUMN priority TEXT NOT NULL DEFAULT 'High';
UPDATE vip_visitor v SET "createdAt" = r."createdAt", "staffId" = r."staffId", priority = r.priority
FROM "MaintenanceRequest" r WHERE v.id = r.id;
ALTER TABLE vip_visitor
  ADD FOREIGN KEY (vip_identity_id) REFERENCES "VipIdentity"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  ADD FOREIGN KEY (unit_id) REFERENCES "Unit"(id) ON UPDATE CASCADE ON DELETE SET NULL,
  ADD FOREIGN KEY ("staffId") REFERENCES "Staff"(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE "VisitorImageImport" DROP CONSTRAINT "VisitorImageImport_requestId_fkey",
  ADD FOREIGN KEY ("requestId") REFERENCES vip_visitor(id) ON DELETE CASCADE;
ALTER TABLE "WorkOrder" ADD COLUMN "vipId" TEXT REFERENCES vip_visitor(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  ADD CONSTRAINT work_order_one_source CHECK ("vipId" IS NULL OR "requestId" IS NULL);
ALTER TABLE "Notification" ADD COLUMN "vipId" TEXT REFERENCES vip_visitor(id) ON UPDATE CASCADE ON DELETE CASCADE,
  ADD CONSTRAINT notification_one_source CHECK ("vipId" IS NULL OR "requestId" IS NULL);
UPDATE "WorkOrder" w SET "vipId" = v.id, "requestId" = NULL FROM vip_visitor v WHERE w."requestId" = v.id;
UPDATE "Notification" n SET "vipId" = v.id, "requestId" = NULL FROM vip_visitor v WHERE n."requestId" = v.id;
CREATE INDEX "WorkOrder_vipId_idx" ON "WorkOrder"("vipId");
CREATE INDEX "Notification_vipId_idx" ON "Notification"("vipId");
INSERT INTO "Counter" (key,value) SELECT 'VIP_VISIT',coalesce(max(substring(code from '^VIP-([0-9]+)$')::int),0) FROM vip_visitor
ON CONFLICT (key) DO UPDATE SET value=greatest("Counter".value,EXCLUDED.value);
COMMIT;
