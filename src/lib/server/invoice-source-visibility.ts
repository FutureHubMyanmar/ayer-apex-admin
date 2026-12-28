import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nativeId } from "@/lib/native-modules";
import { billFamilies,mobileModuleWhere,residentModuleRows,visibleMobileUtilities } from "./native-modules";

// An invoice can include charges from several modules. Returning a partial invoice would change its balance.
export async function visibleResidentInvoices<T extends { id: string }>(
  resident: { id: string; roleId: string | null },
  unitId: string,
  invoices: T[],
  db: Prisma.TransactionClient = prisma,
) {
  if (!invoices.length) return invoices;
  const visible = await mobileModuleWhere("invoices",resident,db,["amount","items","issue-date","due-date","note"]);
  if(visible) invoices=invoices.filter(i=>visible.in.includes(i.id));
  const configs=await db.configuredModule.findMany({where:{id:{in:["maintenance-fees",...billFamilies].map(nativeId)}},select:{id:true,published:true}});
  const active=configs.filter(c=>c.published);
  const prefixes:string[]=[];
  if(active.some(c=>c.id===nativeId("maintenance-fees"))) prefixes.push("maintenanceFee:");
  if(active.some(c=>c.id!==nativeId("maintenance-fees"))) prefixes.push("utilityBill:");
  if(!prefixes.length) return invoices;
  const lines=await db.invoiceItem.findMany({where:{invoiceId:{in:invoices.map(i=>i.id)},OR:prefixes.map(prefix=>({sourceKey:{startsWith:prefix}}))},select:{invoiceId:true,sourceKey:true}});
  if(!lines.length)return invoices;
  const ids=(prefix:string)=>lines.flatMap(l=>l.sourceKey?.startsWith(prefix)?[l.sourceKey.slice(prefix.length)]:[]);
  const [fees,utilities]=await Promise.all([
    db.maintenanceFee.findMany({where:{unitId,id:{in:ids("maintenanceFee:")}}}),
    db.utilityBill.findMany({where:{unitId,id:{in:ids("utilityBill:")}},include:{type:true}})]);
  const allowed=new Set([
    ...(await residentModuleRows("maintenance-fees",resident,fees,["amount","month","due-date"],db)).map(f=>"maintenanceFee:"+f.id),
    ...(await visibleMobileUtilities(resident,utilities,db)).map(f=>"utilityBill:"+f.id)]);
  const denied=new Set(lines.filter(l=>!allowed.has(l.sourceKey!)).map(l=>l.invoiceId));
  return invoices.filter((i) => !denied.has(i.id));
}

export function allowedInvoiceSources(
  fees?: string[],
  late?: string[],
  utilities?:string[],
): Prisma.InvoiceWhereInput {
  const conditions: Prisma.InvoiceItemWhereInput[] = [];
  for (const [prefix, ids] of [
    ["maintenanceFee:", fees],
    ["lateFee:", late],
    ["utilityBill:",utilities],
  ] as const) {
    if (ids)
      conditions.push({
        sourceKey: { startsWith: prefix, notIn: ids.map((id) => prefix + id) },
      });
  }
  return conditions.length ? { items: { none: { OR: conditions } } } : {};
}
