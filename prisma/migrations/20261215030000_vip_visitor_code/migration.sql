BEGIN;

-- Keep the shared request sequence and the original number across category changes.
CREATE FUNCTION set_vip_visitor_code() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.category = 'VIP-Visitor' AND NEW.code ~ '^REQ-[0-9]+$' THEN
        NEW.code := 'VIP-' || substr(NEW.code, 5);
    ELSIF TG_OP = 'UPDATE' AND OLD.category = 'VIP-Visitor'
          AND NEW.category <> 'VIP-Visitor' AND NEW.code ~ '^VIP-[0-9]+$' THEN
        NEW.code := 'REQ-' || substr(NEW.code, 5);
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER set_vip_visitor_code
BEFORE INSERT OR UPDATE OF category, code ON "MaintenanceRequest"
FOR EACH ROW EXECUTE FUNCTION set_vip_visitor_code();

-- The existing AFTER trigger copies the resulting code to vip_visitor.
UPDATE "MaintenanceRequest"
SET code = 'VIP-' || substr(code, 5)
WHERE category = 'VIP-Visitor' AND code ~ '^REQ-[0-9]+$';

COMMIT;
