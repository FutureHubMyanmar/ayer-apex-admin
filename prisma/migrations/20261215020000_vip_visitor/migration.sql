BEGIN;

ALTER TABLE vip_register RENAME TO vip_visitor;
ALTER TABLE vip_visitor RENAME CONSTRAINT vip_register_pkey TO vip_visitor_pkey;
ALTER TABLE vip_visitor RENAME CONSTRAINT vip_register_code_key TO vip_visitor_code_key;
ALTER TABLE vip_visitor RENAME CONSTRAINT vip_register_request_id_fkey TO vip_visitor_request_id_fkey;
ALTER INDEX vip_register_registered_at_idx RENAME TO vip_visitor_registered_at_idx;
ALTER TABLE vip_visitor ADD COLUMN host TEXT CHECK (host IN ('Face', 'LPR'));

UPDATE vip_visitor v SET host = CASE i.type WHEN 'FACE' THEN 'Face' WHEN 'ALPR' THEN 'LPR' END
FROM "VipIdentity" i WHERE i.id = v.vip_identity_id;

ALTER TRIGGER sync_vip_register ON "MaintenanceRequest" RENAME TO sync_vip_visitor;
ALTER FUNCTION sync_vip_register() RENAME TO sync_vip_visitor;

CREATE OR REPLACE FUNCTION sync_vip_visitor() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE camera_host TEXT;
BEGIN
    IF NEW.category = 'VIP-Visitor' THEN
        SELECT CASE type WHEN 'FACE' THEN 'Face' WHEN 'ALPR' THEN 'LPR' END
        INTO camera_host FROM "VipIdentity" WHERE id = NEW."vipIdentityId";

        INSERT INTO vip_visitor (request_id, code, vip_identity_id, host, unit_id, description, status, registered_at)
        VALUES (NEW.id, NEW.code, NEW."vipIdentityId", camera_host, NEW."unitId", NEW.description, NEW.status, NEW.date)
        ON CONFLICT (request_id) DO UPDATE SET
            code = EXCLUDED.code,
            host = CASE WHEN vip_visitor.vip_identity_id IS DISTINCT FROM EXCLUDED.vip_identity_id
                        THEN EXCLUDED.host ELSE vip_visitor.host END,
            vip_identity_id = EXCLUDED.vip_identity_id,
            unit_id = EXCLUDED.unit_id,
            description = EXCLUDED.description,
            status = EXCLUDED.status,
            registered_at = EXCLUDED.registered_at;
    ELSIF TG_OP = 'UPDATE' AND OLD.category = 'VIP-Visitor' THEN
        DELETE FROM vip_visitor WHERE request_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

COMMIT;
