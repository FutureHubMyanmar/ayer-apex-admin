"use client";

import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";

import { OverviewCards } from "./overview-cards";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconClipboardList, IconCircleCheck, IconFileDescription, IconAlertTriangle, IconClock,
  IconIdBadge2, IconWalk, IconCrown, IconUsers, IconCalendarEvent, IconTool,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { exportDashboard, header, type ExportFormat } from "@/lib/client/dashboard-export";
import type { OperationsData } from "@/lib/server/operations-overview";
import { OverviewFilters, type OverviewScope } from "./overview-filters";
import s from "./property-dashboard.module.css";
import o from "./operations-dashboard.module.css";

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
function download(data: OperationsData,scope: OverviewScope, format: ExportFormat) {
  const r=data.report;
  const table=(label:string,g:Grid)=>[[],[label],header(...g.headers),...g.rows,...(g.totals?[g.totals]:[])];
  return exportDashboard(format, [
    [r.kind==="maintenance"?"Maintenance Dashboard":"Visitor Dashboard",scope.start,scope.end],["Tower",data.buildings.find(t=>t.id===scope.tower)?.name??"All","Floor",scope.floor||"All"],
    ...r.cards.map(c=>[c.label,c.value,c.note??""]),...r.strip,[],header(r.kind==="maintenance"?"Request status":"All arrivals"),...r.distribution,
    ...table(r.kind==="maintenance"?"Residential service requests":"Invited arrivals by floor",r.floors),
    ...(r.kind==="maintenance"?[...table("Service requests by location",r.locations),
      ...(r.preventive?[[],header("Preventive maintenance"),...r.preventive]:[]),[],header("Recurring issues"),...r.recurring]:
      [...table("Visitor activity by unit",r.activity),...table("Visitor log",r.log)]),
    [],...r.notes.map(note=>[note]),
  ],scope.end,r.kind);
}

function DataTable({label,grid,heat=false,empty,log=false}:{label:string;grid:Grid;heat?:boolean;empty:string;log?:boolean}) {
  const peak=Math.max(1,...grid.rows.flatMap(row=>row.slice(1,grid.totals && grid.headers.at(-1)==="Total"?-1:undefined).map(Number).filter(Number.isFinite)));
  return <ResponsiveDataTable<{ cells: Grid["rows"][number]; index: number }> fitContainer label={label}
    rows={grid.rows.map((cells,index)=>({cells,index}))} rowKey={row=>row.index}
    message={!grid.rows.length ? empty : undefined}
    columns={grid.headers.map((header,i)=>({
      key: String(i), label: header, footer: grid.totals?.[i],
      cellStyle: ({cells}) => {
        const value = cells[i];
        return heat && i > 0 && header !== "Total" && typeof value === "number" && value > 0
          ? {background: "rgb(210 23 69 / "+(.05+.38*value/peak)+")"} : undefined;
      },
      render: ({cells}) => {
        const value = cells[i];
        return log && (i===1 || i===4)
          ? <span className={o.badge} data-muted={i===4 && value!=="Inside"}>{value}</span> : value;
      },
    }))}
  />;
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

export function OperationsDashboard({initial,dates}:{initial:OperationsData; dates:{start:string;end:string}}) {
  const { lang }=useTranslation();
  const mm=lang==="mm";
  const t=(key:string)=>mm?translations[key]??key:key;
  const [scope,setScope]=useState<OverviewScope>({...dates,tower:"",floor:""});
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
  const serviceColors = ["blue", "green", "amber", "red", "purple"] as const;
  const visitorColors = ["blue", "green", "purple", "teal"] as const;
  const summaryCards=service?r.cards:r.cards.filter(card=>card.label!=="Deliveries received");
  const empty=t("No records for this period.");
  const heading=(text:string)=><h2>{t(text)}</h2>;
  return <div className={s.container}>
    <div className={s.page+" "+o.page} aria-busy={query.isFetching}>
      <header>
        <h1>{t(service?"Maintenance Dashboard":"Visitor Dashboard")}</h1>
        {service && <p>{mm?"ပြုပြင်ရန် တောင်းဆိုမှုများ၊ ရက်လွန်နေသော အလုပ်များနှင့် ကြိုတင်ထိန်းသိမ်းရေး အစီအစဉ်များကို ကြည့်ရှုပါ။":"Track service requests, overdue tasks and preventive maintenance."}</p>}
        {!service && <p>{mm?"ဧည့်သည်ဝင်ရောက်မှု၊ လက်ရှိအတွင်းရှိ ဧည့်သည်များနှင့် အခန်းအလိုက် လာရောက်မှုများကို ကြည့်ရှုပါ။":"Track arrivals, see who’s inside and review visits by unit."}</p>}
      </header>
      <OverviewFilters scope={scope} setScope={setScope} d={data} mm={mm}
        disabled={!valid||query.isError||query.isPlaceholderData} onExport={format=>download(data,scope,format)}/>
      {!valid?<p role="alert">Select a valid reporting period.</p>:query.isError?<p role="alert">Unable to refresh the report. <button onClick={()=>query.refetch()}>Retry</button></p>:<>
        <OverviewCards cards={summaryCards.map((card,i)=>({
          icon:icons[i],label:t(card.label),value:card.value.toLocaleString("en"),href:card.href,
          iconColor: service ? serviceColors[i] : visitorColors[i],
          note:card.note, ...(service ? {} : { tone:"info" }),
        }))} showChevron />
        <div className={o.strip}>
          {service&&heading("All-period backlog")}
          {r.strip.map(([label,value])=><span key={label}>{t(label)} <b>{value.toLocaleString("en")}</b></span>)}
        </div>
        {r.kind==="maintenance"?<>
          <div className={o.location}>
            <section>{heading("Service requests by location")}<DataTable label={t("Service requests by location")} grid={r.locations} heat empty={empty}/></section>
            <section>{heading("Residential service requests")}<DataTable label={t("Residential service requests")} grid={r.floors} heat empty={empty}/></section>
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
            <section>{heading("Invited arrivals by floor")}<DataTable label={t("Invited arrivals by floor")} grid={r.floors} heat empty={empty}/></section>
            <section>{heading("Visitor activity by unit")}<DataTable label={t("Visitor activity by unit")} grid={r.activity} empty={empty}/>{r.highlight&&<p className={o.highlight}>{r.highlight}</p>}</section>
          </div>
          <div className={o.visits}>
            <section>{heading("All arrivals")}<Distribution items={r.distribution}/></section>
            <section>{heading("Visitor log")}<DataTable label={t("Visitor log")} grid={r.log} log empty={empty}/></section>
          </div>
        </>}
      </>}
    </div>
  </div>;
}
