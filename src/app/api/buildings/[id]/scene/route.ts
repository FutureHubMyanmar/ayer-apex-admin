import { buildingOrder, siteTowerFor } from "../../site-towers";
import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { getFormatCtx } from "@/lib/server/crud";
import { d, money, num } from "@/lib/server/format";
import { sceneScope, sceneUnits } from "@/lib/server/scene-units";

export const dynamic = "force-dynamic";


/**
 * Everything the 3D view needs in one request: the building's 3D settings,
 * floors with their units, and per-unit residents, unpaid bills, open
 * maintenance requests, complaints and 360° photos.
 */
export const GET = handle(async (_req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("property");
  const scope=await sceneScope(session);
  const query = new URL(_req.url).searchParams;
  const summary = query.get("view") === "summary";
  const unitId = query.get("unit");
  const ctx = await getFormatCtx();
  const today = dayjs().startOf("day");

  const building = await prisma.building.findUnique({
    where: { id: params.id,AND:scope.buildings },
    include: {
      modelFile: { select: { id: true, name: true } },
      panoramas: { where: { unitId: null }, select: { id: true, title: true, fileId: true } },
      floors: { where:scope.floors,select: { id: true, name: true, level: true, type: true }, orderBy: { level: "asc" } },
      units: sceneUnits(session, summary, unitId,scope),
    },
  });
  if (!building) throw new HttpError(404, "Building not found");
  // Use the same tower order as All Buildings, including in the editor preview.
  const siteTower = building.modelKind === "building" && building.modelFile
    ? siteTowerFor(building.id, await prisma.building.findMany({ where:scope.buildings, orderBy: buildingOrder, select: { id: true } }))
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
    const bills = summary ? [] : [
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
      interiorModelUrl: u.interiorModelFileId ? `/api/files/${u.interiorModelFileId}` : null,
      status: u.status,
      type: u.unitType?.name ?? "-",
      size: u.size,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
      monthlyFee: money(u.monthlyFee, ctx),
      isServiceApartment: u.unitType?.isServiceApartment ?? false,
      isOffice: u.unitType?.isOffice ?? false,
      layout: u.layoutX != null && u.layoutY != null ? { x: u.layoutX, y: u.layoutY, w: u.layoutW, d: u.layoutD } : null,
      residents: summary ? u.residents.map(({ name }) => ({ name })) : u.residents.map((r) => ({ id: r.id, name: r.name, phone: r.phone ?? "-", type: r.residentType?.name ?? "-" })),
      bills,
      totalDue: summary ? undefined : money(totalDue, ctx),
      maintenance: summary ? [] : u.maintenance.map((m) => ({
        id: m.id,
        code: m.code,
        category: m.category,
        priority: m.priority,
        status: m.status,
        date: d(m.date),
        technician: m.technician?.name ?? "Unassigned",
      })),
      complaints: summary ? [] : u.complaints.map((c) => ({ id: c.id, code: c.code, subject: c.subject, status: c.status, date: d(c.date) })),
      panoramas: summary ? [] : u.panoramas.map((p) => ({ id: p.id, title: p.title, imageUrl: `/api/files/${p.fileId}` })),
      flags: {
        unpaid: u.invoices.length + u.maintenanceFees.length + u.utilityBills.length,
        overdue: [...u.invoices, ...u.maintenanceFees, ...u.utilityBills].some((b) => b.dueDate < today.toDate()),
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
      panoramas: building.panoramas.map((p) => ({ id: p.id, title: p.title, imageUrl: `/api/files/${p.fileId}` })),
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
