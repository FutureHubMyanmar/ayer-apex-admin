import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { getFormatCtx } from "@/lib/server/crud";
import { d, money, num } from "@/lib/server/format";
import { serviceRequestScope, canManageServices } from "@/lib/service-permissions";

export const dynamic = "force-dynamic";

const OPEN_WORK = ["Open", "Pending", "In Progress"];
const OPEN_COMPLAINT = ["Pending", "In Progress"];
const UNPAID = ["Unpaid", "Overdue"];

/**
 * Everything the 3D view needs in one request: the building's 3D settings,
 * floors with their units, and per-unit residents, unpaid bills, open
 * maintenance requests, complaints and 360° photos.
 */
export const GET = handle(async (_req: Request, { params }: { params: { id: string } }) => {
  const session = await requireSession();
  const ctx = await getFormatCtx();
  const today = dayjs().startOf("day");

  const building = await prisma.building.findUnique({
    where: { id: params.id },
    include: {
      modelFile: { select: { id: true, name: true } },
      panoramas: { where: { unitId: null }, include: { file: { select: { id: true } } } },
      floors: { orderBy: { level: "asc" } },
      units: {
        orderBy: { unitNumber: "asc" },
        include: {
          unitType: true,
          residents: { where: { status: "Active" }, include: { residentType: true } },
          invoices: { where: { status: { in: UNPAID } }, orderBy: { dueDate: "asc" } },
          maintenanceFees: { where: { status: { in: UNPAID } }, orderBy: { dueDate: "asc" } },
          utilityBills: { where: { status: { in: UNPAID } }, include: { type: true }, orderBy: { dueDate: "asc" } },
          maintenance: { where: { ...serviceRequestScope(session), status: { in: OPEN_WORK } }, include: { technician: true }, orderBy: { date: "desc" } },
          complaints: { where: { ...(canManageServices(session) ? {} : { id: { in: [] as string[] } }), status: { in: OPEN_COMPLAINT } }, orderBy: { date: "desc" } },
          panoramas: { include: { file: { select: { id: true } } } },
        },
      },
    },
  });
  if (!building) throw new HttpError(404, "Building not found");
  // Use the same tower order as All Buildings, including in the editor preview.
  const siteBuildings = building.modelKind === "building" && building.modelFile
    ? await prisma.building.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true } })
    : [];
  const siteTower = siteBuildings.length > 1
    ? { index: Math.max(0, siteBuildings.findIndex((b) => b.id === building.id)), count: siteBuildings.length }
    : undefined;

  const bill = (kind: string, b: { id: string; code: string; amount: unknown; dueDate: Date; status: string }, label: string) => {
    const overdue = dayjs(b.dueDate).isBefore(today);
    return {
      kind,
      id: b.id,
      code: b.code,
      label,
      amount: money(b.amount as any, ctx),
      amountValue: num(b.amount as any),
      dueDate: d(b.dueDate),
      status: b.status === "Unpaid" && overdue ? "Overdue" : b.status,
      overdue,
    };
  };

  const units = building.units.map((u) => {
    const bills = [
      ...u.invoices.map((i) => bill("invoice", i, "Invoice")),
      ...u.maintenanceFees.map((m) => bill("maintenance-fee", m, `Maintenance fee ${m.month}`)),
      ...u.utilityBills.map((b) => bill("utility-bill", b, `${b.type?.name ?? "Utility"} ${b.month}`)),
    ];
    const totalDue = bills.reduce((s, b) => s + b.amountValue, 0);
    return {
      id: u.id,
      floorId: u.floorId,
      buildingName: building.name,
      floorName: building.floors.find((floor) => floor.id === u.floorId)?.name ?? "-",
      unitNumber: u.unitNumber,
      status: u.status,
      type: u.unitType?.name ?? "-",
      size: u.size,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
      monthlyFee: money(u.monthlyFee, ctx),
      isServiceApartment: u.unitType?.isServiceApartment ?? false,
      isOffice: u.unitType?.isOffice ?? false,
      layout: u.layoutX != null && u.layoutY != null ? { x: u.layoutX, y: u.layoutY, w: u.layoutW, d: u.layoutD } : null,
      residents: u.residents.map((r) => ({ id: r.id, name: r.name, phone: r.phone ?? "-", type: r.residentType?.name ?? "-" })),
      bills,
      totalDue: money(totalDue, ctx),
      maintenance: u.maintenance.map((m) => ({
        id: m.id,
        code: m.code,
        category: m.category,
        priority: m.priority,
        status: m.status,
        date: d(m.date),
        technician: m.technician?.name ?? "Unassigned",
      })),
      complaints: u.complaints.map((c) => ({ id: c.id, code: c.code, subject: c.subject, status: c.status, date: d(c.date) })),
      panoramas: u.panoramas.map((p) => ({ id: p.id, title: p.title, imageUrl: `/api/files/${p.file.id}` })),
      flags: {
        unpaid: bills.length,
        overdue: bills.some((b) => b.overdue),
        maintenance: u.maintenance.length,
        urgent: u.maintenance.some((m) => m.priority === "High" || m.priority === "Urgent"),
        complaints: u.complaints.length,
      },
    };
  });

  const count = (status: string) => units.filter((u) => u.status === status).length;

  return NextResponse.json({
    siteTower,
    building: {
      id: building.id,
      code: building.code,
      name: building.name,
      layoutCols: building.layoutCols,
      layoutRows: building.layoutRows,
      floorHeight: building.floorHeight,
      modelScale: building.modelScale,
      modelKind: building.modelKind,
      modelOverlay: building.modelOverlay,
      modelUrl: building.modelFile ? `/api/files/${building.modelFile.id}` : null,
      modelFileName: building.modelFile?.name ?? null,
      panoramas: building.panoramas.map((p) => ({ id: p.id, title: p.title, imageUrl: `/api/files/${p.file.id}` })),
    },
    floors: building.floors.map((f) => ({ id: f.id, name: f.name, level: f.level, type: f.type })),
    units,
    summary: {
      total: units.length,
      Occupied: count("Occupied"),
      Available: count("Available"),
      Maintenance: count("Maintenance"),
      Reserved: count("Reserved"),
      residents: units.reduce((s, u) => s + u.residents.length, 0),
      unpaidUnits: units.filter((u) => u.flags.unpaid > 0).length,
      maintenanceUnits: units.filter((u) => u.flags.maintenance > 0).length,
    },
  });
});
