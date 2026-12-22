import type { Session } from "next-auth";
import { appDayjs, formatAppTime } from "@/lib/date-time";
import { activeVisitorPassWhere } from "@/lib/visitor-dashboard";
import { visitorNameFromImage } from "./vip-recognition";
import { canManageServices, canReadServices, serviceRequestScope } from "@/lib/service-permissions";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "./crud";
import { HttpError } from "./session";
import { floorBands, propertyFilters } from "./property-overview";
import { vipRequestWhere } from "./vip-list";

export type Operation = "maintenance" | "visitors";
type Count = [string, number];
type Row = (string | number)[];
type Grid = { headers: string[]; rows: Row[]; totals?: Row; message?: string };
type Report = {
  cards: { label: string; value: string | number; note?: string; href?: string }[];
  strip: [string,string | number][];
  distribution: Count[]; notes: string[];
} & (
  { kind: "maintenance"; floors: Grid; locations: Grid; preventive: Count[] | null; recurring: Count[] } |
  { kind: "visitors"; floors: Grid; activity: Grid; highlight?: string; daily: Count[]; hourly: Count[]; recent: {id:string; name:string; method:string; time:string; status:string; hasImage:boolean}[] }
);

function matrix(title: string, columns: string[], values: {label:string;counts:number[]}[], totalColumn=false): Grid {
  const rows = values.map(({label,counts}) => [label,...counts,...(totalColumn?[counts.reduce((a,b)=>a+b,0)]:[])]);
  const headers = [title,...columns,...(totalColumn?["Total"]:[])];
  return {headers,rows,totals:["Total",...headers.slice(1).map((_,i)=>rows.reduce((n,row)=>n+Number(row[i+1]),0))]};
}

const sum = (values: number[]) => values.reduce((a,b)=>a+b,0);
const openStates = ["Done","Pending","Open","In Progress","Rework Requested","Overdue","Approved","Assigned"];
const unitSelect = {unitNumber:true,buildingId:true,floor:{select:{level:true}},building:{select:{name:true}}} as const;

export async function operationsOverview(session: Session, kind: Operation, input: Record<string,string>, now=appDayjs()) {
  if (kind === "maintenance" && !canReadServices(session)) throw new HttpError(403,"Access denied");
  if (kind === "visitors") {
    assertCan(getResource("visitors"),session,"read");
  }
  const {start,end,tower,floor} = propertyFilters.parse(input);
  const period = {gte:appDayjs(start).toDate(),lt:appDayjs(end).add(1,"day").toDate()};
  const today = now.startOf("day").toDate();
  const unit = {buildingId:tower || undefined,floor:floor?{level:Number(floor)}:undefined};
  const byUnit = tower || floor ? {unit:{is:unit}} : {};
  // Fetch location metadata alongside the selected report's independent queries.
  async function loadLayout() {
    const [buildings,floors,info] = await Promise.all([
      prisma.building.findMany({select:{id:true,name:true},orderBy:{name:"asc"}}),
      prisma.floor.findMany({select:{level:true,buildingId:true},orderBy:{level:"asc"}}),
      prisma.setting.findUnique({where:{key:"condo-info"},select:{value:true}}),
    ]);
    const towers=buildings.filter(b=>!tower||b.id===tower);
    const names=towers.map(t=>t.name);
    const bands=floorBands(towers,floors.filter(f=>(!tower||tower===f.buildingId)&&(!floor||f.level===Number(floor))).map(f=>f.level));
    const base={buildings,floors,name:String((info?.value as {condoName?:string}|null)?.condoName || "Ayer Apex"),asOf:now.format("DD MMM YYYY")};
    const index=new Map(towers.map((t,i)=>[t.id,i]));
    const floorTable=()=>matrix("Floors",names,bands.rows());
    return { base, towers, names, bands, index, floorTable };
  }
  const layout = loadLayout();

  async function maintenance():Promise<Report> {
    const where={...serviceRequestScope(session),...byUnit,category:{not:"VIP-Visitor"}};
    const [{towers,names,bands,index,floorTable},requests,backlog,tasks]=await Promise.all([
      layout,
      prisma.maintenanceRequest.findMany({where:{...where,date:period},select:{
        category:true,status:true,createdAt:true,unit:{select:unitSelect},
        notifications:{where:{type:{in:["TASK_COMPLETED","REQUEST_COMPLETED_BY_RESIDENT"]}},orderBy:{createdAt:"desc"},take:1,select:{createdAt:true}},
      }}),
      prisma.maintenanceRequest.findMany({where:{...where,date:{lt:period.lt},status:{in:openStates}},select:{
        status:true,staffId:true,technicianId:true,
        workOrders:{where:{OR:[{staffId:{not:null}},{technicianId:{not:null}},{assignees:{some:{}}}]},take:1,select:{id:true}},
      }}),
      canManageServices(session)?prisma.preventiveTask.findMany({where:{status:{not:"Cancelled"}},select:{status:true,nextDue:true}}):null,
    ]);
    const counts = new Map<string,number[]>();
    const statuses = new Map<string,number>();
    const durations:number[]=[];
    let complete=0,open=0,overdue=0,unknown=0;
    for (const q of requests) {
      statuses.set(q.status,(statuses.get(q.status)??0)+1);
      if (openStates.includes(q.status)) open++;
      if (q.status==="Overdue") overdue++;
      if (q.status==="Completed") {
        complete++;
        const at=q.notifications[0]?.createdAt;
        if (at && at>=q.createdAt) durations.push((at.getTime()-q.createdAt.getTime())/3600000);
      }
      const values=counts.get(q.category)??Array<number>(towers.length+2).fill(0);
      const level=q.unit?.floor?.level;
      const i=index.get(q.unit?.buildingId??"");
      if (level!==undefined && level>=1 && level<=3) values[towers.length]++;
      else if (level!==undefined && level>=4 && i!==undefined) { values[i]++; bands.band(level).counts[i]++; }
      else {values[towers.length+1]++;unknown++;}
      counts.set(q.category,values);
    }
    const sorted=[...counts].sort((a,b)=>sum(b[1])-sum(a[1])||a[0].localeCompare(b[0]));
    const preventive:Count[]|null=tasks ? [
      ["Scheduled",tasks.filter(t=>t.status==="Scheduled").length],
      ["Completed",tasks.filter(t=>t.status==="Completed").length],
      ["Upcoming",tasks.filter(t=>t.status==="Upcoming" || (t.status==="Scheduled"&&t.nextDue>=today)).length],
      ["Overdue",tasks.filter(t=>t.status==="Overdue"||(["Scheduled","Upcoming"].includes(t.status)&&t.nextDue<today)).length],
    ]:null;
    const path="/dashboard/maintenance";
    const periodLabel=appDayjs(start).format("D MMM")+" – "+appDayjs(end).format("D MMM");
    return {kind:"maintenance",
      cards:[
        {label:"Service requests",value:requests.length,note:periodLabel,href:path},
        {label:"Completed",value:complete,note:requests.length?(100*complete/requests.length).toFixed(1)+"% of requests":periodLabel,href:path},
        {label:"Open",value:open,note:periodLabel,href:path},
        {label:"Overdue",value:overdue||(!open?0:"—"),note:"Included in open",href:path},
        {label:"Avg resolution",value:durations.length?(sum(durations)/durations.length).toFixed(1)+" h":"—",note:periodLabel,href:path},
      ],
      strip:[["Open",backlog.length],["Unassigned",backlog.filter(q=>!q.staffId&&!q.technicianId&&!q.workOrders.length).length],
        ["Overdue",backlog.filter(q=>q.status==="Overdue").length||(!backlog.length?0:"—")],["Through",appDayjs(end).format("DD MMM YYYY")]],
      locations:matrix("Service",[...names,"Commercial",...(unknown?["Unassigned location"]:[])],sorted.map(([label,values])=>({label,counts:unknown?values:values.slice(0,-1)})),true),
      floors:floorTable(),distribution:[...statuses.entries()],preventive,
      recurring:sorted.filter(([,v])=>sum(v)>1).slice(0,4).map(([label,v])=>[label,sum(v)]),
      notes:["Backlog counts requests opened by the end date that are still open. Overdue requires an explicit overdue status. Resolution uses recorded completion events.",
        ...(tasks?["Preventive maintenance is site-wide. Upcoming and overdue include scheduled tasks by due date."]:[])],
    };
  }

  async function visitors():Promise<Report> {
    const where = {
      ...vipRequestWhere(session), ...byUnit,
      registeredAt: { ...period, lte: now.toDate() },
      status: { notIn: ["Cancelled", "Declined", "Rejected"] },
    };
    const [{names,bands,index,floorTable}, visits, records, generatedPasses, activePasses, unexpiredPasses] = await Promise.all([
      layout,
      prisma.visitor.findMany({
        where:{...byUnit,checkIn:{...period,lte:now.toDate()},status:where.status,unitId:{not:null}},
        select:{name:true,phone:true,unitId:true,unit:{select:unitSelect}},
      }),
      prisma.vipVisitor.findMany({
        where, orderBy:[{registeredAt:"desc"},{createdAt:"desc"},{id:"desc"}],
        select:{ id:true, code:true, registeredAt:true, status:true, host:true, description:true,
          unitId:true, unit:{select:unitSelect}, vipIdentityId:true,
          vipIdentity:{select:{displayName:true}}, visitorImage:{select:{fileName:true,path:true}} },
      }),
      prisma.visitorPass.findMany({
        where: { createdAt: { ...period, lte: now.toDate() }, hostUnit: { is: unit } },
        select: { hostUnit: { select: { buildingId: true, floor: { select: { level: true } } } } },
      }),
      prisma.visitorPass.count({ where: activeVisitorPassWhere(now.toDate()) }),
      prisma.visitorPass.count({ where: { status: { not: "Expired" }, validTo: { gt: now.toDate() } } }),
    ]);
    const visitorLabel=(v:(typeof records)[number])=>
      v.description.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim() || visitorNameFromImage(v.visitorImage?.fileName,v.vipIdentity?.displayName) || v.code;
    const activity=new Map<string,{number:string;tower:string;floor:number|string;visits:number;people:Set<string>}>();
    type VisitUnit=(typeof visits)[number]["unit"];
    const add=(id:string|null,u:VisitUnit,person:string)=>{
      if(!id||!u)return;
      const item=activity.get(id)??{number:u.unitNumber,tower:u.building?.name??"—",floor:u.floor?.level??"—",visits:0,people:new Set<string>()};
      item.visits++;
      item.people.add(person);
      activity.set(id,item);
    };
    const floorCounts=new Map<string,number>();
    for(const invitation of generatedPasses){
      const level=invitation.hostUnit?.floor?.level;
      const i=index.get(invitation.hostUnit?.buildingId??"");
      if(level!==undefined&&i!==undefined){
        bands.band(level).counts[i]++;
        const key=names[i]+" · Floor "+level;
        floorCounts.set(key,(floorCounts.get(key)??0)+1);
      }
    }
    for(const v of visits){
      add(v.unitId,v.unit,v.phone?.trim()||v.name.trim().toLowerCase());
    }
    const days = new Map<string,number>();
    const hourly:Count[] = Array.from({length:24},(_,h)=>[String(h).padStart(2,"0")+":00",0]);
    let face=0, lpr=0, inProgress=0, completed=0;
    for(const record of records){
      if(record.unitId) add(record.unitId,record.unit,record.vipIdentityId??visitorLabel(record).toLowerCase());
      if(record.host==="Face") face++;
      if(record.host==="LPR") lpr++;
      if(record.status==="In Progress") inProgress++;
      if(record.status==="Completed") completed++;
      const time=formatAppTime(record.registeredAt,"YYYY-MM-DD HH:mm:ss");
      const day=time.slice(0,10);
      days.set(day,(days.get(day)??0)+1);
      hourly[Number(time.slice(11,13))][1]++;
    }
    const first=appDayjs(start);
    const span=appDayjs(end).diff(first,"day")+1;
    // Fill quiet days without expanding arbitrary multi-year ranges.
    const daily:Count[]=span<=366 ? Array.from({length:span},(_,i)=>{
      const day=first.add(i,"day").format("YYYY-MM-DD");
      return [day,days.get(day)??0];
    }) : [...days.entries()].sort(([a],[b])=>a.localeCompare(b));
    // Both series are chronological. Keep the first interval when counts tie.
    const peak = (series:Count[]) => series.reduce<Count>(
      (best,entry)=>entry[1]>best[1]?entry:best, ["—",0]
    )[0];
    const top=[...floorCounts].sort((a,b)=>b[1]-a[1])[0];
    const other=records.length-face-lpr;
    const distribution:Count[]=[["Face",face],["LPR",lpr]];
    if(other) distribution.push(["Other",other]);
    const href="/dashboard/visitors/vip-visitor";
    return {kind:"visitors",
      cards:[
        {label:"Total Visitor Records",value:face+lpr+unexpiredPasses},
        {label:"Walk-in Visitors",value:face,href:href+"?host=Face"},
        {label:"Vehicle Visitors",value:lpr,href:href+"?host=LPR"},
        {label:"Active Visitors",value:activePasses,href:"/dashboard/visitors/registration?status=Active"},
      ],
      strip:[["In progress",inProgress],["Completed",completed],["Busiest day",peak(daily)],["Peak hour",peak(hourly)]],
      floors:floorTable(),
      activity:{headers:["Unit","Tower","Floor","Visits","Unique visitors"],rows:[...activity.values()].sort((a,b)=>b.visits-a.visits||a.number.localeCompare(b.number)).slice(0,5).map(t=>[t.number,t.tower,t.floor,t.visits,t.people.size])},
      highlight:top ? `${top[0]} · ${top[1]} generated visitor ${top[1] === 1 ? "pass" : "passes"}` : undefined,
      daily,hourly,distribution,
      recent:records.slice(0,5).map(v=>({
        id:v.id, name:visitorLabel(v),
        method:v.host==="Face" || v.host==="LPR" ? v.host : "Other",
        time:formatAppTime(v.registeredAt,"YYYY-MM-DD HH:mm:ss"),status:v.status,
        hasImage:!!v.visitorImage?.path && !v.visitorImage.path.startsWith("demo://"),
      })),
      notes:["Total records add Walk-in Visitors (VIP Face), Vehicle Visitors (VIP LPR), and unexpired visitor passes. The selected period and location apply to VIP arrivals. Active visitors are passes currently valid across the property.",
        "Trends count VIP records. Floor totals count passes created in the selected period, grouped by the host unit’s floor, including passes later revoked or expired. Unit activity includes check-ins and VIP records. Times are in Myanmar time. Tied peaks show the earliest day or hour."],
    };
  }
  const report = await (kind === "maintenance" ? maintenance() : visitors());
  return { ...(await layout).base, report };
}
export type OperationsData = Awaited<ReturnType<typeof operationsOverview>>;
