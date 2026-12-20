import { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { appDayjs } from "@/lib/date-time";
import { chargeName, isEvCharging } from "@/lib/invoice-charge";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "./crud";
import { chargeCategory, utilityChargeNames } from "./invoice-list-charges";
import { paymentMethodLabel } from "./portal-payment";
import { propertyFilters } from "./property-overview";

type Bucket = {
  month: string; selected: boolean; count: number; billed: number; collected: number;
  outstanding: number; overdue: number; units: string[] | null; review: number;
};

function category(description: string, types: Map<string,string>) {
  const kind = chargeCategory(description,types);
  if (kind === "maintenance-fees") return "Maintenance";
  if (kind === "late-fees") return "Late fees";
  if (kind === "parking-fees") return "Parking";
  if (isEvCharging(description)) return "EV charging";
  const utility = types.get(chargeName(description));
  if (utility && /internet|iptv|entertainment/i.test(utility)) return "Internet & IPTV";
  return utility || "Other charges";
}

export async function billingOverview(session: Session, input: Record<string,string>) {
  for (const name of ["invoices","payments","refunds"]) assertCan(getResource(name),session,"read");
  const {start,end,tower,floor} = propertyFilters.parse(input);
  const from = appDayjs(start).toDate();
  const cutoff = appDayjs(end);
  const until = cutoff.add(1,"day").toDate();
  const first = cutoff.startOf("month").subtract(5,"month");
  const unit = {buildingId:tower||undefined,floor:floor?{level:Number(floor)}:undefined};
  const scoped = !!(tower||floor);
  const location = scoped?{unit:{is:unit}}:{};
  const locationPayment: Prisma.PaymentWhereInput = scoped ? {OR:[
    {invoice:{is:location}}, {maintenanceFee:{is:location}}, {utilityBill:{is:location}},
    {invoiceId:null,maintenanceFeeId:null,utilityBillId:null,resident:{is:location}},
  ]}:{};
  const unitNumber = {select:{unitNumber:true}};
  const noBill = {invoiceId:null,maintenanceFeeId:null,utilityBillId:null};
  const excluded = ["Cancelled","Void","Draft"];

  // Sum receipts per invoice before grouping. Split payments cannot multiply billed amounts.
  // All balances, including the six monthly invoice cohorts, use the selected end date.
  const ledger = prisma.$queryRaw<Bucket[]>`
    WITH bills AS (
      SELECT i.id, i."issueDate", i."unitId", i."dueDate", i.status, i.amount
      FROM "Invoice" i LEFT JOIN "Unit" u ON u.id=i."unitId" LEFT JOIN "Floor" f ON f.id=u."floorId"
      WHERE i."issueDate"<${until} AND i.status NOT IN (${Prisma.join(excluded)})
      ${tower?Prisma.sql`AND u."buildingId"=${tower}`:Prisma.empty}
      ${floor?Prisma.sql`AND f.level=${Number(floor)}`:Prisma.empty}
    ), receipts AS (
      SELECT p."invoiceId", count(*) FILTER (WHERE p.status='Completed') AS completed,
        sum(p.amount) FILTER (WHERE p.status='Completed' AND p.date<${until}) AS paid,
        bool_or(p.status='Pending' AND p.date<${until}) AS review
      FROM "Payment" p JOIN bills b ON b.id=p."invoiceId" GROUP BY p."invoiceId"
    ), balances AS (
      SELECT b.*, r.review, CASE WHEN b.status='Paid' AND coalesce(r.completed,0)=0 THEN 0
        ELSE greatest(b.amount-coalesce(r.paid,0),0) END AS remaining
      FROM bills b LEFT JOIN receipts r ON b.id=r."invoiceId"
    )
    SELECT CASE WHEN "issueDate">=${first.toDate()} THEN to_char("issueDate" + interval '6 hours 30 minutes','YYYY-MM') ELSE '' END AS month,
      "issueDate">=${from} AS selected, count(*)::int AS count, sum(amount)::float8 AS billed,
      sum(amount-remaining)::float8 AS collected, sum(remaining)::float8 AS outstanding,
      coalesce(sum(remaining) FILTER (WHERE "dueDate"<${cutoff.toDate()}),0)::float8 AS overdue,
      array_agg(DISTINCT "unitId") FILTER (WHERE "dueDate"<${cutoff.toDate()} AND remaining>0 AND "unitId" IS NOT NULL) AS units,
      count(*) FILTER (WHERE review)::int AS review
    FROM balances GROUP BY 1,2`;

  const [buildings,floors,info,currency,rows,items,types,unmatched,refunds,payments] = await Promise.all([
    prisma.building.findMany({select:{id:true,name:true},orderBy:{name:"asc"}}),
    prisma.floor.findMany({select:{buildingId:true,level:true},orderBy:{level:"asc"}}),
    prisma.setting.findUnique({where:{key:"condo-info"},select:{value:true}}),
    prisma.setting.findUnique({where:{key:"currency-tax"},select:{value:true}}),
    ledger,
    prisma.invoiceItem.findMany({
      where:{invoice:{...location,issueDate:{gte:from,lt:until},status:{notIn:excluded}}},
      select:{description:true,quantity:true,unitPrice:true},
    }),
    utilityChargeNames(prisma),
    prisma.payment.count({where:{...locationPayment,...noBill,status:"Completed",date:{lt:until}}}),
    prisma.refund.count({where:{...location,status:"Pending",date:{lt:until}}}),
    prisma.payment.findMany({
      where:{...locationPayment,date:{lt:until},status:{notIn:["Cancelled","Void"]}},
      orderBy:[{date:"desc"},{id:"desc"}],take:3,
      select:{date:true,status:true,amount:true,paymentMethod:{select:{name:true,code:true}},
        invoice:{select:{unit:unitNumber,resident:{select:{name:true}},items:{select:{description:true}}}},
        maintenanceFee:{select:{unit:unitNumber}},utilityBill:{select:{type:{select:{name:true}},unit:unitNumber}},
        resident:{select:{name:true,unit:unitNumber}}},
    }),
  ]);
  const trend = Array.from({length:6},(_,i)=>({month:first.add(i,"month").format("YYYY-MM"),billed:0,collected:0}));
  const cents = (n:number)=>Math.round(n*100);
  let billed=0,collected=0,outstanding=0,overdue=0,allOutstanding=0,allOverdue=0,review=0,count=0;
  const units=new Set<string>(), allUnits=new Set<string>();
  for (const row of rows) {
    const bar=trend.find(t=>t.month===row.month);
    if (bar) {
      bar.billed+=cents(row.billed);
      bar.collected+=cents(row.collected);
    }
    allOutstanding+=cents(row.outstanding);
    allOverdue+=cents(row.overdue);
    review+=row.review;
    for (const id of row.units??[]) allUnits.add(id);
    if (!row.selected) continue;
    count+=row.count;
    billed+=cents(row.billed);
    collected+=cents(row.collected);
    outstanding+=cents(row.outstanding);
    overdue+=cents(row.overdue);
    for (const id of row.units??[]) units.add(id);
  }
  const categories=new Map<string,number>();
  let remainder=billed;
  for (const item of items) {
    const label=category(item.description,types);
    const value=cents(item.unitPrice.toNumber())*item.quantity;
    categories.set(label,(categories.get(label)??0)+value);
    remainder-=value;
  }
  if (remainder) {
    const label=remainder<0?"Adjustments":"Other charges";
    categories.set(label,(categories.get(label)??0)+remainder);
  }
  return {
    buildings,floors,name:String((info?.value as {condoName?:string}|null)?.condoName||"Ayer Apex"),
    currency:String((currency?.value as {currencyCode?:string}|null)?.currencyCode||"MMK"),
    count,billed:billed/100,collected:collected/100,outstanding:outstanding/100,overdue:overdue/100,
    allOutstanding:allOutstanding/100,allOverdue:allOverdue/100,units:units.size,allUnits:allUnits.size,
    review,unmatched,refunds,
    trend:trend.map(t=>({...t,billed:t.billed/100,collected:t.collected/100})),
    categories:[...categories].sort((a,b)=>b[1]-a[1]).map(([label,value])=>({label,value:value/100})),
    recent:payments.map(p=>{
      const invoiceTypes=[...new Set(p.invoice?.items.map(i=>category(i.description,types)))];
      return {
        unit:(p.invoice?.unit??p.maintenanceFee?.unit??p.utilityBill?.unit??p.resident?.unit)?.unitNumber??"—",
        resident:p.resident?.name??p.invoice?.resident?.name??"—",
        type:p.invoice?invoiceTypes.join(", ")||"Invoice":p.maintenanceFee?"Maintenance":p.utilityBill?.type?.name??"Other",
        amount:p.amount.toNumber(),method:paymentMethodLabel(p.paymentMethod)??"—",status:p.status,
        date:appDayjs(p.date).format("YYYY-MM-DD"),
      };
    }),
  };
}
export type BillingData = Awaited<ReturnType<typeof billingOverview>>;
