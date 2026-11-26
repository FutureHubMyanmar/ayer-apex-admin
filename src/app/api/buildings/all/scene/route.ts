import { SITE_TOWER_CODES } from "../../site-towers";
import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/session";
import { getFormatCtx } from "@/lib/server/crud";
import { d, money, num } from "@/lib/server/format";
import { serviceRequestScope, canManageServices } from "@/lib/service-permissions";

export const dynamic = "force-dynamic";

const OPEN_WORK = ["Open", "Pending", "In Progress"];
const OPEN_COMPLAINT = ["Pending", "In Progress"];
const UNPAID = ["Unpaid", "Overdue"];

/**
 * GET /api/buildings/all/scene
 * Returns the same shape as /api/buildings/[id]/scene but merges all buildings.
 * The `building` field uses a synthetic "All Buildings" record.
 * Each unit's floorId is globally unique so the 3D scene can position them per-building.
 * The floors array carries a `buildingId` and `buildingName` extra field used by the
 * multi-building BlockBuilding renderer to group and offset towers side-by-side.
 */
export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  const ctx = await getFormatCtx();
  const today = dayjs().startOf("day");

  const siteOnly = new URL(request.url).searchParams.get("site") === "towers";
  const buildings = await prisma.building.findMany({
    where: siteOnly ? { code: { in: [...SITE_TOWER_CODES] } } : undefined,
    orderBy: siteOnly ? { code: "asc" } : [{ name: "asc" }, { id: "asc" }],
    include: {
      modelFile: { select: { id: true, name: true } },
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

  const bill = (
    kind: string,
    b: { id: string; code: string; amount: unknown; dueDate: Date; status: string },
    label: string,
  ) => {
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

  // Collect all floors with extra building metadata
  const allFloors = buildings.flatMap((bld) =>
    bld.floors.map((f) => ({
      id: f.id,
      name: f.name,
      level: f.level,
      type: f.type,
      buildingId: bld.id,
      buildingName: bld.name,
    })),
  );

  // Collect all units
  const allUnits = buildings.flatMap((bld) =>
    bld.units.map((u) => {
      const bills = [
        ...u.invoices.map((i) => bill("invoice", i, "Invoice")),
        ...u.maintenanceFees.map((m) => bill("maintenance-fee", m, `Maintenance fee ${m.month}`)),
        ...u.utilityBills.map((b) => bill("utility-bill", b, `${b.type?.name ?? "Utility"} ${b.month}`)),
      ];
      const totalDue = bills.reduce((s, b) => s + b.amountValue, 0);
      return {
        id: u.id,
        floorId: u.floorId,
        buildingId: bld.id,
        buildingName: bld.name,
        floorName: bld.floors.find((floor) => floor.id === u.floorId)?.name ?? "-",
        unitNumber: u.unitNumber,
        status: u.status,
        type: u.unitType?.name ?? "-",
        size: u.size,
        bedrooms: u.bedrooms,
        bathrooms: u.bathrooms,
        monthlyFee: money(u.monthlyFee, ctx),
        isServiceApartment: u.unitType?.isServiceApartment ?? false,
        isOffice: u.unitType?.isOffice ?? false,
        layout:
          u.layoutX != null && u.layoutY != null
            ? { x: u.layoutX, y: u.layoutY, w: u.layoutW, d: u.layoutD }
            : null,
        residents: u.residents.map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone ?? "-",
          type: r.residentType?.name ?? "-",
        })),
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
        complaints: u.complaints.map((c) => ({
          id: c.id,
          code: c.code,
          subject: c.subject,
          status: c.status,
          date: d(c.date),
        })),
        panoramas: u.panoramas.map((p) => ({
          id: p.id,
          title: p.title,
          imageUrl: `/api/files/${p.file.id}`,
        })),
        flags: {
          unpaid: bills.length,
          overdue: bills.some((b) => b.overdue),
          maintenance: u.maintenance.length,
          urgent: u.maintenance.some((m) => m.priority === "High" || m.priority === "Urgent"),
          complaints: u.complaints.length,
        },
      };
    }),
  );

  const count = (status: string) => allUnits.filter((u) => u.status === status).length;

  // The synthetic record supplies shared controls; each building retains its own model.
  const maxCols = Math.max(...buildings.map((b) => b.layoutCols), 6);
  const maxRows = Math.max(...buildings.map((b) => b.layoutRows), 4);
  const maxFloors = Math.max(...buildings.map((b) => b.floors.length), 1);
  const siteModel = buildings.find((b) => b.modelKind === "building" && b.modelFile);

  return NextResponse.json({
    building: {
      id: "all",
      code: "ALL",
      name: siteOnly ? "Tower C + Tower D" : "All Buildings",
      layoutCols: maxCols,
      layoutRows: maxRows,
      floorHeight: buildings[0]?.floorHeight ?? 3,
      modelScale: siteModel?.modelScale ?? 1,
      modelKind: "building",
      modelOverlay: null,
      modelUrl: siteModel?.modelFile ? `/api/files/${siteModel.modelFile.id}` : null,
      modelFileName: siteModel?.modelFile?.name ?? null,
      panoramas: [],
      // Extra: list of building ids + their display widths for the multi-tower renderer
      buildingMeta: buildings.map((b) => ({
        id: b.id,
        name: b.name,
        color: b.color,
        layoutCols: b.layoutCols,
        layoutRows: b.layoutRows,
        floorHeight: b.floorHeight,
        floorCount: b.floors.length,
      })),
    },
    buildings: buildings.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      color: b.color,
      layoutCols: b.layoutCols,
      layoutRows: b.layoutRows,
      floorHeight: b.floorHeight,
      floorCount: b.floors.length,
      modelScale: b.modelScale,
      modelKind: b.modelKind,
      modelOverlay: b.modelOverlay,
      modelUrl: b.modelFile ? `/api/files/${b.modelFile.id}` : null,
      modelFileName: b.modelFile?.name ?? null,
      panoramas: [],
    })),
    floors: allFloors,
    units: allUnits,
    summary: {
      total: allUnits.length,
      Occupied: count("Occupied"),
      Available: count("Available"),
      Maintenance: count("Maintenance"),
      Reserved: count("Reserved"),
      residents: allUnits.reduce((s, u) => s + u.residents.length, 0),
      unpaidUnits: allUnits.filter((u) => u.flags.unpaid > 0).length,
      maintenanceUnits: allUnits.filter((u) => u.flags.maintenance > 0).length,
      buildings: buildings.length,
      maxFloors,
    },
  });
});
