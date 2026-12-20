import type { Session } from "next-auth";
import { appDayjs } from "@/lib/date-time";
import { visitorNameFromImage } from "./vip-recognition";
import { canManageServices, canReadServices, serviceRequestScope, taskAssignedToUser } from "@/lib/service-permissions";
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
  cards: { label: string; value: string | number; note?: string; href: string }[];
  strip: [string,string | number][];
  floors: Grid; distribution: Count[]; notes: string[];
} & (
  { kind: "maintenance"; locations: Grid; preventive: Count[] | null; recurring: Count[] } |
  { kind: "visitors"; activity: Grid; log: Grid; highlight?: string }
);

function matrix(title: string, columns: string[], values: {label:string;counts:number[]}[], totalColumn=false): Grid {
  const rows = values.map(({label,counts}) => [label,...counts,...(totalColumn?[counts.reduce((a,b)=>a+b,0)]:[])]);
  const headers = [title,...columns,...(totalColumn?["Total"]:[])];
  return {headers,rows,totals:["Total",...headers.slice(1).map((_,i)=>rows.reduce((n,row)=>n+Number(row[i+1]),0))]};
}

const sum = (values: number[]) => values.reduce((a,b)=>a+b,0);
const openStates = ["Done","Pending","Open","In Progress","Rework Requested","Overdue","Approved","Assigned"];
const invited = ["Single Entry","Multiple Entry","Contractor","Invited"];
const closed = ["Cancelled","Checked Out","Declined","Rejected"];
const unitSelect = {unitNumber:true,buildingId:true,floor:{select:{level:true}},building:{select:{name:true}}} as const;

export async function operationsOverview(session: Session, kind: Operation, input: Record<string,string>, now=appDayjs()) {
  if (kind === "maintenance" && !canReadServices(session)) throw new HttpError(403,"Access denied");
  if (kind === "visitors") {
    for (const name of ["visitors","visitor-passes","visitor-approvals","deliveries"]) assertCan(getResource(name),session,"read");
  }
  const {start,end,tower,floor} = propertyFilters.parse(input);
  const period = {gte:appDayjs(start).toDate(),lt:appDayjs(end).add(1,"day").toDate()};
  const today = now.startOf("day").toDate();
  const unit = {buildingId:tower || undefined,floor:floor?{level:Number(floor)}:undefined};
  const byUnit = tower || floor ? {unit:{is:unit}} : {};
  const byHost = tower || floor ? {hostUnit:{is:unit}} : {};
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
    const current={...byUnit,checkIn:{lte:now.toDate()},checkOut:null,status:{notIn:closed}};
    const [{names,bands,index,floorTable},visits,vips,inside,invitations,pending,received,collected,waiting]=await Promise.all([
      layout,
      prisma.visitor.findMany({where:{...byUnit,checkIn:{...period,lte:now.toDate()},status:{notIn:["Cancelled","Rejected","Declined"]}},
        select:{name:true,type:true,phone:true,unitId:true,unit:{select:unitSelect},checkIn:true,checkOut:true,status:true},orderBy:{checkIn:"desc"}}),
      prisma.vipVisitor.findMany({where:{...vipRequestWhere(session),...byUnit,registeredAt:{...period,lte:now.toDate()},status:{notIn:["Cancelled","Declined","Rejected"]}},
        select:{code:true,registeredAt:true,unitId:true,unit:{select:unitSelect},vipIdentityId:true,
          vipIdentity:{select:{displayName:true}},status:true,host:true,description:true,
          visitorImage:{select:{fileName:true}},
          workOrders:{where:canManageServices(session)?{}:taskAssignedToUser(session.user.id),
            orderBy:{createdAt:"desc"},take:1,select:{location:true}},
        },orderBy:{registeredAt:"desc"}}),
      prisma.visitor.groupBy({by:["type"],where:current,_count:true}),
      prisma.visitorPass.count({where:{...byHost,createdAt:period,status:{notIn:["Cancelled","Revoked","Rejected"]}}}),
      prisma.visitorApproval.count({where:{...byHost,status:"Pending"}}),
      prisma.delivery.count({where:{...byUnit,arrival:period,status:{not:"Cancelled"}}}),
      prisma.delivery.count({where:{...byUnit,arrival:period,status:{in:["Delivered","Collected"]}}}),
      prisma.delivery.count({where:{...byUnit,status:"Arrived",departure:null}}),
    ]);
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
    let invitedCount=0, vipCount=vips.length;
    const arrivals=visits.map(v=>{
      const type=invited.includes(v.type)?"Invited":v.type==="VIP"?"VIP":"Walk-in";
      if(type==="VIP") vipCount++;
      if(type==="Invited"){
        invitedCount++;
        const level=v.unit?.floor?.level;
        const i=index.get(v.unit?.buildingId??"");
        if(level!==undefined&&level>=4&&i!==undefined){
          bands.band(level).counts[i]++;
          const key=names[i]+" · Floor "+level;
          floorCounts.set(key,(floorCounts.get(key)??0)+1);
        }
      }
      add(v.unitId,v.unit,v.phone?.trim()||v.name.trim().toLowerCase());
      return {time:v.checkIn,row:[v.name,type,v.unit?.unitNumber??"—","—",v.checkOut?"Checked out":v.status==="Checked In"?"Inside":v.status]};
    });
    for(const v of vips){
      const guest=v.description.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim() || visitorNameFromImage(v.visitorImage?.fileName,v.vipIdentity?.displayName) || v.code;
      const method=v.host==="Face" || v.host==="LPR" ? v.host : "—";
      add(v.unitId,v.unit,v.vipIdentityId??guest.toLowerCase());
      arrivals.push({time:v.registeredAt,row:[guest,"VIP",v.unit?.unitNumber||v.workOrders[0]?.location||"—",method,v.status]});
    }
    const top=[...floorCounts].sort((a,b)=>b[1]-a[1])[0];
    const walk=arrivals.length-invitedCount-vipCount;
    const path="/dashboard/visitors/";
    const vipAllowed=canReadServices(session);
    const distribution:Count[]=[["Invited",invitedCount],["Walk-in",walk],["VIP",vipCount]];
    return {kind:"visitors",
      cards:[
        {label:"Invited arrivals",value:invitedCount,href:path+"history"},
        {label:"Walk-in arrivals",value:walk,href:path+"history"},
        {label:"VIP arrivals",value:vipAllowed?vipCount:(vipCount||"—"),href:path+(vipAllowed?"vip-visitor":"history")},
        {label:"Currently inside",value:sum(inside.map(i=>i._count)),note:sum(inside.filter(i=>invited.includes(i.type)).map(i=>i._count))+" invited · "+sum(inside.filter(i=>i.type==="VIP").map(i=>i._count))+" VIP",href:path+"history"},
        {label:"Deliveries received",value:received,href:path+"delivery"},
      ],
      strip:[["Invitations",invitations],["Pending approval",pending],["Parcels collected",collected],["Awaiting collection",waiting]],
      floors:floorTable(),distribution,
      activity:{headers:["Unit","Tower","Floor","Visits","Unique visitors"],rows:[...activity.values()].sort((a,b)=>b.visits-a.visits||a.number.localeCompare(b.number)).slice(0,5).map(t=>[t.number,t.tower,t.floor,t.visits,t.people.size])},
      highlight:top?top[0]+" · "+top[1]+" invited arrivals":undefined,
      log:{headers:["Guest","Type","Unit / Location","Access method","Status"],rows:arrivals.sort((a,b)=>b.time.getTime()-a.time.getTime()).slice(0,5).map(a=>a.row)},
      notes:["Pass-type check-ins count as invited. Other non-VIP check-ins count as walk-ins. VIP registrations follow your access permissions.",
        "Inside, pending approval and awaiting collection are live. Unique visitors are estimated by phone, name or VIP identity. Unrecorded access methods appear as —."],
    };
  }
  const report = await (kind === "maintenance" ? maintenance() : visitors());
  return { ...(await layout).base, report };
}
export type OperationsData = Awaited<ReturnType<typeof operationsOverview>>;
