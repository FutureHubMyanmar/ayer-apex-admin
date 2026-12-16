BEGIN;

CREATE TABLE vip_register (
    request_id TEXT PRIMARY KEY REFERENCES "MaintenanceRequest"(id) ON DELETE CASCADE ON UPDATE CASCADE,
    code TEXT NOT NULL UNIQUE,
    vip_identity_id TEXT,
    unit_id TEXT,
    description TEXT NOT NULL,
    status TEXT NOT NULL,
    registered_at TIMESTAMP(3) NOT NULL
);
CREATE INDEX vip_register_registered_at_idx ON vip_register (registered_at);

-- Both the image watcher and manual requests write to MaintenanceRequest.
-- Keep registration and workflow changes in the same transaction.
CREATE FUNCTION sync_vip_register() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.category = 'VIP-Visitor' THEN
        INSERT INTO vip_register (request_id, code, vip_identity_id, unit_id, description, status, registered_at)
        VALUES (NEW.id, NEW.code, NEW."vipIdentityId", NEW."unitId", NEW.description, NEW.status, NEW.date)
        ON CONFLICT (request_id) DO UPDATE SET
            code = EXCLUDED.code,
            vip_identity_id = EXCLUDED.vip_identity_id,
            unit_id = EXCLUDED.unit_id,
            description = EXCLUDED.description,
            status = EXCLUDED.status,
            registered_at = EXCLUDED.registered_at;
    ELSIF TG_OP = 'UPDATE' AND OLD.category = 'VIP-Visitor' THEN
        DELETE FROM vip_register WHERE request_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER sync_vip_register
AFTER INSERT OR UPDATE OF category, code, "vipIdentityId", "unitId", description, status, date
ON "MaintenanceRequest" FOR EACH ROW EXECUTE FUNCTION sync_vip_register();

INSERT INTO vip_register (request_id, code, vip_identity_id, unit_id, description, status, registered_at)
SELECT id, code, "vipIdentityId", "unitId", description, status, date
FROM "MaintenanceRequest" WHERE category = 'VIP-Visitor';

COMMIT;
