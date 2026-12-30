-- Remember approval atomically for admin edits, mobile decisions and the booking worker.
CREATE FUNCTION remember_workflow_approval() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IN ('Approved', 'Confirmed') THEN
    NEW."wasApproved" := true;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW."wasApproved" := OLD."wasApproved";
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE "AmenityBooking" ADD COLUMN "wasApproved" BOOLEAN NOT NULL DEFAULT false;
UPDATE "AmenityBooking" SET "wasApproved" = true WHERE status IN ('Approved', 'Confirmed') OR id IN (SELECT "bookingId" FROM "BookingBill");
CREATE TRIGGER remember_approval BEFORE INSERT OR UPDATE OF status ON "AmenityBooking"
FOR EACH ROW EXECUTE FUNCTION remember_workflow_approval();

ALTER TABLE "MoveRequest" ADD COLUMN "wasApproved" BOOLEAN NOT NULL DEFAULT false;
UPDATE "MoveRequest" SET "wasApproved" = true WHERE status IN ('Approved', 'Confirmed');
CREATE TRIGGER remember_approval BEFORE INSERT OR UPDATE OF status ON "MoveRequest"
FOR EACH ROW EXECUTE FUNCTION remember_workflow_approval();

ALTER TABLE "Refund" ADD COLUMN "wasApproved" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Refund" SET "wasApproved" = true WHERE status IN ('Approved', 'Confirmed');
CREATE TRIGGER remember_approval BEFORE INSERT OR UPDATE OF status ON "Refund"
FOR EACH ROW EXECUTE FUNCTION remember_workflow_approval();

ALTER TABLE "Expense" ADD COLUMN "wasApproved" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Expense" SET "wasApproved" = true WHERE status IN ('Approved', 'Confirmed');
CREATE TRIGGER remember_approval BEFORE INSERT OR UPDATE OF status ON "Expense"
FOR EACH ROW EXECUTE FUNCTION remember_workflow_approval();
