import { Prisma } from "@prisma/client";

// Linked charges move into the invoice once it is issued. LateFee.invoiceId
// identifies the original overdue invoice, not the bill collecting the fee.
export function billingLedger(until: Date, tower: string, floor: string) {
  // Billing timestamps are stored as UTC without a PostgreSQL time zone.
  const cutoff = Prisma.sql`(${until} AT TIME ZONE 'UTC')`;
  return Prisma.sql`
    issued AS (
      SELECT * FROM "Invoice" WHERE "issueDate"<${cutoff} AND status NOT IN ('Cancelled','Void','Draft')
    ), standalone AS (
      SELECT 'utilityBill:'||b.id AS key, b."unitId", b."createdAt" AS "issueDate", b."dueDate",
             b.status, b.amount, coalesce(t.name,'Utility') AS category, b.code, b.month AS reference
      FROM "UtilityBill" b LEFT JOIN "UtilityBillType" t ON t.id=b."typeId"
      UNION ALL
      SELECT 'maintenanceFee:'||id, "unitId", "createdAt", "dueDate", status, amount, 'Maintenance', code, month FROM "MaintenanceFee"
      UNION ALL
      SELECT 'parkingFee:'||p.id, v."unitId", p.date, NULL, p.status, p.amount, 'Parking', p.code, p.type
      FROM "ParkingFee" p LEFT JOIN "Vehicle" v ON v.id=p."vehicleId"
      UNION ALL
      SELECT 'lateFee:'||l.id, i."unitId", l."createdAt", NULL, l.status, l.amount, 'Late fees', l.code, i.code
      FROM "LateFee" l LEFT JOIN "Invoice" i ON i.id=l."invoiceId"
      WHERE i.status IS DISTINCT FROM 'Cancelled'
    ), charges AS (
      SELECT 'invoice:'||id AS key, "unitId", "issueDate", "dueDate", status, amount, NULL::text AS category, code, NULL::text AS reference FROM issued
      UNION ALL
      SELECT * FROM standalone s WHERE s."issueDate"<${cutoff} AND s.status NOT IN ('Cancelled','Void','Draft')
        AND NOT EXISTS (SELECT 1 FROM "InvoiceItem" x JOIN issued i ON i.id=x."invoiceId" WHERE x."sourceKey"=s.key)
    ), bills AS (
      SELECT c.*, u."buildingId" AS building FROM charges c
      LEFT JOIN "Unit" u ON u.id=c."unitId" LEFT JOIN "Floor" f ON f.id=u."floorId"
      WHERE true
      ${tower ? Prisma.sql`AND u."buildingId"=${tower}` : Prisma.empty}
      ${floor ? Prisma.sql`AND f.level=${Number(floor)}` : Prisma.empty}
    ), payments AS (
      SELECT b.key,b.building,p.date,p.amount,p.status FROM "Payment" p JOIN bills b
        ON b.key=coalesce('invoice:'||p."invoiceId",'utilityBill:'||p."utilityBillId",'maintenanceFee:'||p."maintenanceFeeId")
    ), receipts AS (
      SELECT key, count(*) FILTER (WHERE status='Completed') AS completed,
        sum(amount) FILTER (WHERE status='Completed' AND date<${cutoff}) AS paid,
        bool_or(status='Pending' AND date<${cutoff}) AS review
      FROM payments GROUP BY key
    ), balances AS (
      SELECT b.*, r.review, CASE WHEN b.status='Paid' AND coalesce(r.completed,0)=0 THEN 0
        ELSE greatest(b.amount-coalesce(r.paid,0),0) END AS remaining
      FROM bills b LEFT JOIN receipts r USING(key)
    )`;
}
