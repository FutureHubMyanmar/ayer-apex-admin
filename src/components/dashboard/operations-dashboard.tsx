"use client";

import { OverviewCards } from "./overview-cards";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  IconClipboardList, IconCircleCheck, IconFileDescription, IconAlertTriangle, IconClock,
  IconIdBadge2, IconWalk, IconCrown, IconUsers, IconCalendarEvent, IconTool,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { exportCsv } from "@/lib/client/dashboard-csv";
import type { OperationsData } from "@/lib/server/operations-overview";
import { menuDashboards, type DashboardSource } from "@/lib/menu-dashboards";
import { OverviewFilters, type OverviewScope } from "./overview-filters";
import s from "./property-dashboard.module.css";
import o from "./operations-dashboard.module.css";

const VisitorTools = dynamic(()=>import("@/components/visitor/visitor-dashboard").then(m=>m.VisitorDashboard));
const Reports = dynamic(()=>import("./menu-dashboard").then(m=>m.MenuDashboardView));
type Report = OperationsData["report"];
type Grid = Report["floors"];
type Counts = Report["distribution"];
const colors = ["#b0163f","#ef9daf","#f1bd73","#a8a7ad","#748bad","#8e68a1"];
const translations: Record<string,string> = {
  "Maintenance Dashboard":"ပြုပြင်ထိန်းသိမ်းမှု ဒက်ရှ်ဘုတ်","Visitor Dashboard":"ဧည့်သည် ဒက်ရှ်ဘုတ်",
  "Service requests":"ဝန်ဆောင်မှု တောင်းဆိုချက်များ","Completed":"ပြီးစီး","Open":"ဆောင်ရွက်ရန်","Overdue":"ရက်လွန်",
  "Avg resolution":"ပျမ်းမျှကြာချိန်","All-period backlog":"ဆောင်ရွက်ရန်ကျန်ရှိမှု","Unassigned":"တာဝန်မပေးရသေး",
  "Service requests by location":"နေရာအလိုက် တောင်းဆိုမှုများ","Residential service requests":"လူနေခန်း ပြုပြင်ရန် တောင်းဆိုမှုများ",
  "Request status":"တောင်းဆိုမှုအခြေအနေ","Preventive maintenance":"ကြိုတင်ပြုပြင်ထိန်းသိမ်းမှု","Recurring issues":"ထပ်တလဲလဲဖြစ်သော ပြဿနာများ",
  "Invited arrivals":"ဖိတ်ကြားထားသူများ","Walk-in arrivals":"တိုက်ရိုက်လာသူများ","VIP arrivals":"VIP ဧည့်သည်များ",
  "Currently inside":"အတွင်းရှိ ဧည့်သည်များ","Invitations":"ဖိတ်ကြားမှုများ",
  "Pending approval":"အတည်ပြုရန်ကျန်","Parcels collected":"ယူပြီးပါဆယ်များ","Awaiting collection":"လာယူရန်ကျန်",
  "Invited arrivals by floor":"အထပ်အလိုက် ဖိတ်ကြားဧည့်သည်များ","Visitor activity by unit":"အခန်းအလိုက် ဧည့်သည်များ",
  "All arrivals":"လာရောက်သူအားလုံး","Visitor log":"ဧည့်သည်မှတ်တမ်း","No records for this period.":"ဤကာလအတွင်း မှတ်တမ်းမရှိပါ။",
};
function download(data: OperationsData,scope: OverviewScope) {
  const r=data.report;
  const table=(label:string,g:Grid)=>[[],[label],g.headers,...g.rows,...(g.totals?[g.totals]:[])];
  exportCsv([
    [data.name,r.kind,scope.start,scope.end],["Tower",data.buildings.find(t=>t.id===scope.tower)?.name??"All","Floor",scope.floor||"All"],
    ...r.cards.map(c=>[c.label,c.value,c.note??""]),...r.strip,[],[r.kind==="maintenance"?"Request status":"All arrivals"],...r.distribution,
    ...table(r.kind==="maintenance"?"Residential service requests":"Invited arrivals by floor",r.floors),
    ...(r.kind==="maintenance"?[...table("Service requests by location",r.locations),
      ...(r.preventive?[[],["Preventive maintenance"],...r.preventive]:[]),[],["Recurring issues"],...r.recurring]:
      [...table("Visitor activity by unit",r.activity),...table("Visitor log",r.log)]),
    [],...r.notes.map(note=>[note]),
  ],scope.end,r.kind);
}

function DataTable({grid,heat=false,empty,log=false}:{grid:Grid;heat?:boolean;empty:string;log?:boolean}) {
  const peak=Math.max(1,...grid.rows.flatMap(row=>row.slice(1,grid.totals && grid.headers.at(-1)==="Total"?-1:undefined).map(Number).filter(Number.isFinite)));
  return <div className={s.scroll}>
    <table className={o.table}>
      <thead><tr>{grid.headers.map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
      <tbody>{grid.rows.map((row,i)=><tr key={i}>{row.map((v,j)=>{
        const shade=heat && typeof v==="number" && v>0 && grid.headers[j]!=="Total";
        return j===0?<th scope="row" key={j}>{v}</th>:<td key={j} style={shade?{background:"rgb(210 23 69 / "+(.05+.38*v/peak)+")"}:undefined}>
          {log && (j===1||j===4)?<span className={o.badge} data-muted={j===4&&v!=="Inside"}>{v}</span>:v}
        </td>;
      })}</tr>)}
      {!grid.rows.length && <tr><td colSpan={grid.headers.length} className={o.empty}>{empty}</td></tr>}</tbody>
      {grid.totals && <tfoot><tr>{grid.totals.map((v,i)=><td key={i}>{v}</td>)}</tr></tfoot>}
    </table>
  </div>;
}

function Distribution({items}:{items:Counts}) {
  const total=items.reduce((n,[,v])=>n+v,0);
  let angle=0;
  const stops=items.map(([,v],i)=>{
    const start=angle;
    angle+=total?360*v/total:0;
    return colors[i%colors.length]+" "+start+"deg "+angle+"deg";
  });
  return <div className={o.distribution}>
    <div className={o.ring} style={{background:total?"conic-gradient("+stops.join(",")+")":"#dedede"}}><strong>{total.toLocaleString("en")}</strong></div>
    <div>{items.map(([k,v],i)=><div className={o.row} key={k}><i style={{background:colors[i%colors.length]}}/>{k}<b>{v.toLocaleString("en")}</b></div>)}</div>
  </div>;
}

export function OperationsDashboard({initial,dates,sources}:{initial:OperationsData; dates:{start:string;end:string};sources:DashboardSource[]}) {
  const { lang }=useTranslation();
  const mm=lang==="mm";
  const t=(key:string)=>mm?translations[key]??key:key;
  const [scope,setScope]=useState<OverviewScope>({...dates,tower:"",floor:""});
  const [expanded,setExpanded]=useState(false);
  const {kind}=initial.report;
  const valid=!!scope.start&&!!scope.end&&scope.start<=scope.end;
  const query=useQuery({
    queryKey:["operations-overview",kind,scope],
    queryFn:({signal})=>api<OperationsData>("/api/dashboard/operations?"+new URLSearchParams({kind,...scope}),{signal}),
    enabled:valid,staleTime:30000,refetchInterval:60000,retry:1,
    initialData:!scope.tower&&!scope.floor&&scope.start===dates.start&&scope.end===dates.end?initial:undefined,
    placeholderData:prev=>prev,
  });
  const data=query.data??initial;
  const r=data.report;
  const service=r.kind==="maintenance";
  const icons=service?[IconClipboardList,IconCircleCheck,IconFileDescription,IconAlertTriangle,IconClock]:[IconIdBadge2,IconWalk,IconCrown,IconUsers];
  const summaryCards=service?r.cards:r.cards.filter(card=>card.label!=="Deliveries received");
  const empty=t("No records for this period.");
  const heading=(text:string)=><h2>{t(text)}</h2>;
  return <div className={s.container}>
    <div className={s.page+" "+o.page} aria-busy={query.isFetching}>
      <header>
        <h1>{t(service?"Maintenance Dashboard":"Visitor Dashboard")}</h1>
        {!service && <p>{mm?"ဧည့်သည်ဝင်ရောက်မှု၊ လက်ရှိအတွင်းရှိ ဧည့်သည်များနှင့် အခန်းအလိုက် လာရောက်မှုများကို ကြည့်ရှုပါ။":"Track arrivals, see who’s inside and review visits by unit."}</p>}
      </header>
      <OverviewFilters scope={scope} setScope={setScope} d={data} mm={mm}
        disabled={!valid||query.isError||query.isPlaceholderData} onExport={()=>download(data,scope)}/>
      {!valid?<p role="alert">Select a valid reporting period.</p>:query.isError?<p role="alert">Unable to refresh the report. <button onClick={()=>query.refetch()}>Retry</button></p>:<>
        <OverviewCards cards={summaryCards.map((card,i)=>({
          icon:icons[i],label:t(card.label),value:card.value.toLocaleString("en"),href:card.href,
          ...(service ? { description:card.note } : { note:card.note, tone:"info" }),
        }))} />
        <div className={o.strip} data-service={service}>
          {service&&heading("All-period backlog")}
          {r.strip.map(([label,value])=><span key={label}>{t(label)} <b>{value.toLocaleString("en")}</b></span>)}
        </div>
        {r.kind==="maintenance"?<>
          <div className={o.location}>
            <section>{heading("Service requests by location")}<DataTable grid={r.locations} heat empty={empty}/></section>
            <section>{heading("Residential service requests")}<DataTable grid={r.floors} heat empty={empty}/></section>
          </div>
          <div className={o.bottom}>
            <section>{heading("Request status")}<Distribution items={r.distribution.length?r.distribution:[["Pending",0],["In Progress",0],["Completed",0],["Cancelled",0]]}/></section>
            {r.preventive&&<section>{heading("Preventive maintenance")}{r.preventive.map(([label,v],i)=>{
              const Icon=[IconCalendarEvent,IconCircleCheck,IconClock,IconAlertTriangle][i];
              return <Link className={o.row} key={label} href="/dashboard/maintenance/preventive" prefetch={false}><Icon/>{t(label)}<b>{v}</b></Link>;
            })}</section>}
            <section>{heading("Recurring issues")}{r.recurring.length?r.recurring.map(([label,v])=><div className={o.row} key={label}><IconTool/>{label}<b>{v}</b></div>):<p className={o.empty}>No repeated service categories for this period.</p>}</section>
          </div>
        </>:<>
          <div className={o.activity}>
            <section>{heading("Invited arrivals by floor")}<DataTable grid={r.floors} heat empty={empty}/></section>
            <section>{heading("Visitor activity by unit")}<DataTable grid={r.activity} empty={empty}/>{r.highlight&&<p className={o.highlight}>{r.highlight}</p>}</section>
          </div>
          <div className={o.visits}>
            <section>{heading("All arrivals")}<Distribution items={r.distribution}/></section>
            <section>{heading("Visitor log")}<DataTable grid={r.log} log empty={empty}/></section>
          </div>
        </>}
        <small>{r.notes.join(" ")}</small>
      </>}
      <nav><button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?"Hide":"Show"} {service?"maintenance reports":"visitor search & reports"}</button>
        {service?<Link href="/dashboard/maintenance/orders">Work orders</Link>:<>
          <Link href="/dashboard/visitors/registration">Register visitor</Link><Link href="/dashboard/visitors/approval">Approvals</Link><Link href="/dashboard/visitors/delivery">Deliveries</Link>
        </>}
      </nav>
    </div>
    {expanded&&(service?<Reports menu="maintenance" config={menuDashboards.maintenance} sources={sources}/>:<VisitorTools/>)}
  </div>;
}
