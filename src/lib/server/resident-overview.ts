import type { Session } from "next-auth";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "./crud";

const filters = z.object({
  start: z.string().date(), end: z.string().date(),
  tower: z.string().max(100).default(""), type: z.string().max(100).default(""),
}).refine(v => v.start <= v.end, "Invalid reporting period");

function residentKey(unit: string, name: string) {
  return JSON.stringify([unit, name.trim().replace(/\s+/g," ").toLowerCase()]);
}

export async function residentOverview(session: Session, input: Record<string,string>) {
  for (const key of ["residents","family-members","move-requests"]) assertCan(getResource(key),session,"read");
  const {start,end,tower,type} = filters.parse(input);
  const from = appDayjs(start).toDate();
  const until = appDayjs(end).add(1,"day").toDate();
  const location = tower ? {unit:{is:{buildingId:tower}}} : {};
  const period = {gte:from,lt:until};
  const scope = {...location,residentTypeId:type||undefined};
  const [buildings,types,records,created,moves] = await Promise.all([
    prisma.building.findMany({select:{id:true,name:true},orderBy:{name:"asc"}}),
    prisma.residentType.findMany({select:{id:true,name:true},orderBy:{name:"asc"}}),
    prisma.resident.findMany({
      where:{...scope,createdAt:{lt:until},status:"Active"},
      select:{
        id:true,name:true,unitId:true,status:true,residentType:{select:{name:true}},
        unit:{select:{unitNumber:true,buildingId:true,building:{select:{name:true}},floor:{select:{name:true}}}},
        family:{where:{createdAt:{lt:until}},select:{status:true}},
      },
      orderBy:[{name:"asc"},{id:"asc"}],
    }),
    prisma.resident.count({where:{...scope,createdAt:period}}),
    prisma.moveRequest.findMany({
      where:{...location,OR:[{status:"Completed"},{createdAt:period}]},
      select:{type:true,status:true,createdAt:true,...(type?{unitId:true,residentName:true}:{})},
    }),
  ]);
  // A move has no resident foreign key. Only apply name/unit matching for a type filter.
  let matched = moves;
  if (type) {
    const people = await prisma.resident.findMany({where:location,select:{name:true,unitId:true,residentTypeId:true}});
    const keys = new Map<string,Set<string|null>>();
    for (const person of people) {
      if (!person.unitId) continue;
      const key=residentKey(person.unitId,person.name);
      const associated=keys.get(key)??new Set<string|null>();
      associated.add(person.residentTypeId);
      keys.set(key,associated);
    }
    matched=moves.filter(move=>{
      if (!move.unitId || !move.residentName) return false;
      const associated=keys.get(residentKey(move.unitId,move.residentName));
      return associated?.size===1 && associated.has(type);
    });
  }
  const recent=matched.filter(m=>m.createdAt>=from && m.createdAt<until);
  const moveTypes=new Map<string,number>();
  for (const move of recent) moveTypes.set(move.type,(moveTypes.get(move.type)??0)+1);
  const empty = (name:string) => ({name,owners:0,tenants:0,other:0,family:0});
  const groups=new Map(buildings.filter(b=>!tower||b.id===tower).map(b=>[b.id,empty(b.name)]));
  let activeFamily=0;
  const directory=records.map(r=>{
    const key=r.unit?.buildingId??"";
    const group=groups.get(key)??empty("Unassigned");
    const label=r.residentType?.name??"Unspecified";
    if (label==="Owner") group.owners++;
    else if (label==="Tenant") group.tenants++;
    else group.other++;
    group.family+=r.family.length;
    activeFamily+=r.family.filter(f=>f.status==="Active").length;
    groups.set(key,group);
    return {id:r.id,name:r.name,tower:group.name,floor:r.unit?.floor?.name??"—",
      unit:r.unit?.unitNumber??"—",type:label,status:r.status};
  });
  const towers=[...groups.values()];
  return {buildings,types,towers,directory,created,activeFamily,
    completed:matched.filter(m=>m.status==="Completed").length,
    moves:recent.length,moveTypes:[...moveTypes.entries()]};
}
export type ResidentData = Awaited<ReturnType<typeof residentOverview>>;
