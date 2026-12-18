import type { Session } from "next-auth";
import type { Prisma } from "@prisma/client";
import { serviceRequestScope, canManageServices } from "@/lib/service-permissions";

export function sceneUnits(session: Session, summary: boolean, unitId: string | null) {
  const detail = !summary;
  const unpaid = {
    where: { status: { in: ["Unpaid", "Overdue"] } },
    orderBy: { dueDate: "asc" as const },
  };
  const bill = { dueDate: true, id: detail, code: detail, amount: detail, status: detail };
  const name = { select: { name: true } };
  return {
    where: unitId ? { id: unitId } : undefined,
    orderBy: { unitNumber: "asc" },
    select: {
      id: true, unitNumber: true, floorId: true, interiorModelFileId: true, status: true,
      size: true, bedrooms: true, bathrooms: true, monthlyFee: true,
      layoutX: true, layoutY: true, layoutW: true, layoutD: true,
      unitType: { select: { name: true, isServiceApartment: true, isOffice: true } },
      residents: { where: { status: "Active" }, select: {
        name: true, id: detail, phone: detail, residentType: detail && name,
      } },
      invoices: { ...unpaid, select: bill },
      maintenanceFees: { ...unpaid, select: { ...bill, month: detail } },
      utilityBills: { ...unpaid, select: { ...bill, month: detail, type: detail && name } },
      maintenance: {
        where: { ...serviceRequestScope(session), status: { in: ["Open", "Pending", "In Progress"] } },
        orderBy: { date: "desc" },
        select: { priority: true, id: detail, code: detail, category: detail, status: detail,
          date: detail, technician: detail && name },
      },
      complaints: {
        where: { ...(canManageServices(session) ? {} : { id: { in: [] as string[] } }),
          status: { in: ["Pending", "In Progress"] } },
        orderBy: { date: "desc" },
        select: { id: true, code: detail, subject: detail, status: detail, date: detail },
      },
      panoramas: detail && { select: { id: true, title: true, fileId: true } },
    },
  } satisfies Prisma.Building$unitsArgs;
}
