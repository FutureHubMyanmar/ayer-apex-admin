import { Prisma } from "@prisma/client";

export type LedgerScope = { buildings?: string[]; units?: string[]; fees?: string[]; late?: string[]; invoices?:string[]; payments?:string[]; utilities?:string[];requests?:string[] };
export function allowedIds(column: Prisma.Sql, ids?: string[]) {
  return ids === undefined
    ? Prisma.empty
    : ids.length
      ? Prisma.sql`AND ${column} IN (${Prisma.join(ids)})`
      : Prisma.sql`AND false`;
}

// Linked charges move into the invoice once it is issued. LateFee.invoiceId
// identifies the original overdue invoice, not the bill collecting the fee.
export function billingLedger(until: Date, tower: string, floor: string, scope:LedgerScope={}) {
  // Billing timestamps are stored as UTC without a PostgreSQL time zone.
  const cutoff = Prisma.sql`(${until} AT TIME ZONE 'UTC')`;
  const hiddenSource=(prefix:string,ids?:string[])=>ids===undefined?Prisma.empty:Prisma.sql`AND NOT EXISTS (
    SELECT 1 FROM "InvoiceItem" item WHERE item."invoiceId"="Invoice".id AND left(item."sourceKey",${prefix.length}::int)=${prefix}
    ${ids.length?Prisma.sql`AND item."sourceKey" NOT IN (${Prisma.join(ids.map(id=>prefix+id))})`:Prisma.empty})`;
  return Prisma.sql`
    issued AS (
      SELECT * FROM "Invoice" WHERE "issueDate"<${cutoff} AND status NOT IN ('Cancelled','Void','Draft')
      ${allowedIds(Prisma.sql`"Invoice".id`,scope.invoices)} ${hiddenSource("utilityBill:",scope.utilities)} ${hiddenSource("maintenanceFee:",scope.fees)} ${hiddenSource("lateFee:",scope.late)}
    ), standalone AS (
      SELECT 'utilityBill:'||b.id AS key, b."unitId", b."createdAt" AS "issueDate", b."dueDate",
             b.status, b.amount, coalesce(t.name,'Utility') AS category, b.code, b.month AS reference
      FROM "UtilityBill" b LEFT JOIN "UtilityBillType" t ON t.id=b."typeId" WHERE true ${allowedIds(Prisma.sql`b.id`,scope.utilities)}
      UNION ALL
      SELECT 'maintenanceFee:'||id, "unitId", "createdAt", "dueDate", status, amount, 'Maintenance', code, month FROM "MaintenanceFee" WHERE true ${allowedIds(Prisma.sql`id`,scope.fees)}
      UNION ALL
      SELECT 'parkingFee:'||p.id, v."unitId", p.date, NULL, p.status, p.amount, 'Parking', p.code, p.type
      FROM "ParkingFee" p LEFT JOIN "Vehicle" v ON v.id=p."vehicleId"
      UNION ALL
      SELECT 'lateFee:'||l.id, i."unitId", l."createdAt", NULL, l.status, l.amount, 'Late fees', l.code, i.code
      FROM "LateFee" l LEFT JOIN "Invoice" i ON i.id=l."invoiceId"
      WHERE i.status IS DISTINCT FROM 'Cancelled' ${allowedIds(Prisma.sql`l.id`,scope.late)}
    ), charges AS (
      SELECT 'invoice:'||id AS key, "unitId", "issueDate", "dueDate", status, amount, NULL::text AS category, code, NULL::text AS reference FROM issued
      UNION ALL
      SELECT * FROM standalone s WHERE s."issueDate"<${cutoff} AND s.status NOT IN ('Cancelled','Void','Draft')
        AND NOT EXISTS (SELECT 1 FROM "InvoiceItem" x JOIN issued i ON i.id=x."invoiceId" WHERE x."sourceKey"=s.key)
    ), bills AS (
      SELECT c.*, u."buildingId" AS building FROM charges c
      LEFT JOIN "Unit" u ON u.id=c."unitId" LEFT JOIN "Floor" f ON f.id=u."floorId"
      WHERE true ${allowedIds(Prisma.sql`u.id`,scope.units)} ${allowedIds(Prisma.sql`u."buildingId"`,scope.buildings)}
      ${tower ? Prisma.sql`AND u."buildingId"=${tower}` : Prisma.empty}
      ${floor ? Prisma.sql`AND f.level=${Number(floor)}` : Prisma.empty}
    ), payments AS (
      SELECT b.key,b.building,p.date,p.amount,p.status FROM "Payment" p JOIN bills b
        ON b.key=coalesce('invoice:'||p."invoiceId",'utilityBill:'||p."utilityBillId",'maintenanceFee:'||p."maintenanceFeeId") ${allowedIds(Prisma.sql`p.id`,scope.payments)}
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
