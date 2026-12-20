import type { Session } from "next-auth";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { canReadServices, serviceRequestScope } from "@/lib/service-permissions";

export const propertyFilters = z.object({
  start: z.string().date(), end: z.string().date(),
  tower: z.string().max(100).default(""),
  floor: z.string().regex(/^(?:-?\d{1,6})?$/).default(""),
}).refine(v => v.start <= v.end, "Invalid reporting period");

type Location = { buildingId: string | null; floor: { level: number } | null };
type RequestCount = { unitId: string | null; category: string; status: string; _count: number };
const open = new Set(["Open","Pending","In Progress","Rework Requested"]);

export function floorBands(towers: {id: string}[], levels: number[]) {
  const bands = new Map<number, {label: string; counts: number[]}>();
  function band(level: number) {
    const first = level === 24 || level === 25 ? 24 : level >= 26
      ? 26 + Math.floor((level-26)/4)*4 : Math.floor(level/4)*4;
    if (!bands.has(first)) bands.set(first, {
      label: first === 24 ? "24–25 Duplex" : first+"–"+(first+3), counts: towers.map(() => 0),
    });
    return bands.get(first)!;
  }
  for (const level of levels) if (level >= 4) band(level);
  return { band, rows: () => [...bands.entries()].sort(([a],[b]) => b-a).map(([,v]) => v) };
}

export function residentialRequests(
  towers: {id: string; name: string}[], levels: number[],
  units: Map<string, Location>, requests: RequestCount[],
) {
  const columns = new Map(towers.map((t,i) => [t.id,i]));
  const { band, rows } = floorBands(towers, levels);
  const issues = new Map<string, { tower: string; level: number; category: string; reports: number; units: Set<string>; open: number }>();
  let commercial = 0, unassigned = 0;
  for (const row of requests) {
    const unit = row.unitId && units.get(row.unitId);
    if (!unit || !unit.floor || !unit.buildingId) { unassigned += row._count; continue; }
    const level = unit.floor.level;
    const index = columns.get(unit.buildingId);
    if (index === undefined || level < 1) { unassigned += row._count; continue; }
    if (level <= 3) { commercial += row._count; continue; }
    band(level).counts[index] += row._count;
    const key = JSON.stringify([index,level,row.category]);
    const issue = issues.get(key) ?? { tower: towers[index].name, level, category: row.category, reports: 0, units: new Set<string>(), open: 0 };
    issue.reports += row._count;
    issue.units.add(row.unitId!);
    if (open.has(row.status)) issue.open += row._count;
    issues.set(key,issue);
  }
  const top = [...issues.values()].sort((a,b) => b.reports-a.reports || b.open-a.open || a.tower.localeCompare(b.tower) || a.level-b.level || a.category.localeCompare(b.category))
    .slice(0,5).map(r => ({...r, units: r.units.size}));
  return { bands: rows(), top, commercial, unassigned };
}

export async function propertyOverview(session: Session, input: Record<string,string>) {
  const {start,end,tower,floor} = propertyFilters.parse(input);
  const where = { buildingId: tower || undefined, floor: floor ? { level: Number(floor) } : undefined };
  const services = canReadServices(session);
  const [buildings, floors, units, facilities, info, requests] = await Promise.all([
    prisma.building.findMany({ select: {id:true,name:true}, orderBy: {name:"asc"} }),
    prisma.floor.findMany({ select: {buildingId:true,level:true}, orderBy: {level:"asc"} }),
    prisma.unit.findMany({ where, select: {id:true,buildingId:true,status:true,floor:{select:{level:true}}} }),
    prisma.facility.count(),
    prisma.setting.findUnique({where:{key:"condo-info"},select:{value:true}}),
    services ? prisma.maintenanceRequest.groupBy({
      by:["unitId","category","status"],
      where: { ...serviceRequestScope(session), category:{not:"VIP-Visitor"}, status:{notIn:["Cancelled","Declined"]},
        date:{gte:appDayjs(start).toDate(),lt:appDayjs(end).add(1,"day").toDate()},
        ...(tower || floor ? {unit:{is:where}} : {}),
      }, _count:true,
    }) : [],
  ]);
  const towers = buildings.filter(b => !tower || b.id === tower).map(b => ({...b,total:0,occupied:0,vacant:0}));
  const byId = new Map(towers.map(t => [t.id,t]));
  let occupied = 0, vacant = 0;
  for (const u of units) {
    const t = byId.get(u.buildingId ?? "");
    if (t) t.total++;
    if (u.status === "Occupied") { occupied++; if (t) t.occupied++; }
    if (["Available","Vacant"].includes(u.status)) { vacant++; if (t) t.vacant++; }
  }
  const levels = floors.filter(f => (!tower || f.buildingId === tower) && (!floor || f.level === Number(floor))).map(f => f.level);
  return {
    name: String((info?.value as {condoName?:string} | null)?.condoName || "Ayer Apex"),
    buildings, floors, towers, total: units.length, occupied, vacant, facilities,
    residential: services ? residentialRequests(towers,levels,new Map(units.map(u => [u.id,u])),requests) : null,
  };
}
export type PropertyOverviewData = Awaited<ReturnType<typeof propertyOverview>>;
