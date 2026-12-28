import {utilityReportIds,reportModuleWhere} from "./native-modules";
import type { Session } from "next-auth";
import type { Prisma } from "@prisma/client";
import { serviceRequestScope, canManageServices } from "@/lib/service-permissions";

export async function sceneScope(session: Session) {
  const [buildings, floors, units, types, fees, complaints, technicians] = await Promise.all([
    reportModuleWhere("buildings", session, [
      "name",
      "address",
      "color",
      "layout-cols",
      "layout-rows",
      "floor-height",
      "model-file-id",
      "model-scale",
      "model-kind",
      "model-overlay",
    ]),
    reportModuleWhere("floors", session, ["name", "level", "type"]),
    reportModuleWhere("units", session, [
      "unit-number",
      "floor-id",
      "size",
      "bedrooms",
      "bathrooms",
      "monthly-fee",
      "unit-type-id",
    ]),
    reportModuleWhere("unit-types", session, ["name", "is-service-apartment", "is-office"]),
    reportModuleWhere("maintenance-fees", session, ["amount", "month", "due-date"]),
    canManageServices(session) ? reportModuleWhere("complaints", session, ["subject", "date"]) : {},
    canManageServices(session) ? reportModuleWhere("technicians", session, ["name"]) : { id: undefined },
  ]);
  const [invoices,utilityIds,requests]=await Promise.all([
    reportModuleWhere("invoices",session,["amount","due-date"]),utilityReportIds(session),reportModuleWhere("maintenance-requests",session,["priority","date","category"])]);
  return { buildings, floors, units, types, fees, complaints, technicians,invoices,utilityIds,requests };
}
export function sceneUnits(session: Session, summary: boolean, unitId: string | null,scope?:Awaited<ReturnType<typeof sceneScope>>) {
  const detail = !summary;
  const unpaid = {
    where: { status: { in: ["Unpaid", "Overdue"] } },
    orderBy: { dueDate: "asc" as const },
  };
  const bill = { dueDate: true, id: detail, code: detail, amount: detail, status: detail };
  const name = { select: { name: true } };
  return {
    where: { AND:[scope?.units ?? {}, unitId ? {id:unitId} : {},...(scope?.types.id ? [{OR:[{unitTypeId:null},{unitTypeId:scope.types.id}]}] : []),...(scope?.floors.id ? [{OR:[{floorId:null},{floorId:scope.floors.id}]}] : [])] },
    orderBy: { unitNumber: "asc" },
    select: {
      id: true, unitNumber: true, floorId: true, interiorModelFileId: true, status: true,
      size: true, bedrooms: true, bathrooms: true, monthlyFee: true,
      layoutX: true, layoutY: true, layoutW: true, layoutD: true,
      unitType: { select: { name: true, isServiceApartment: true, isOffice: true } },
      residents: { where: { status: "Active" }, select: {
        name: true, id: detail, phone: detail, residentType: detail && name,
      } },
      invoices: { ...unpaid,where:{...unpaid.where,...scope?.invoices},select: bill },
      maintenanceFees: { ...unpaid, where:{...unpaid.where,...scope?.fees},select: { ...bill, month: detail } },
      utilityBills: { ...unpaid,where:{...unpaid.where,id:scope?.utilityIds?{in:scope.utilityIds}:undefined},select: { ...bill, month: detail, type: detail && name } },
      maintenance: {
        where: { AND:[serviceRequestScope(session),scope?.requests ?? {}], ...(scope?.technicians.id && {OR:[{technicianId:null},{technicianId:scope.technicians.id}]}), status: { in: ["Open", "Pending", "In Progress"] } },
        orderBy: { date: "desc" },
        select: { priority: true, id: detail, code: detail, category: detail, status: detail,
          date: detail, technician: detail && name },
      },
      complaints: {
        where: { ...(canManageServices(session) ? scope?.complaints : { id: { in: [] as string[] } }),
          status: { in: ["Pending", "In Progress"] } },
        orderBy: { date: "desc" },
        select: { id: true, code: detail, subject: detail, status: detail, date: detail },
      },
      panoramas: detail && { select: { id: true, title: true, fileId: true } },
    },
  } satisfies Prisma.Building$unitsArgs;
}
