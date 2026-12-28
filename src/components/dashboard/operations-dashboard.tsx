"use client";

import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";

import { Avatar } from "@mantine/core";
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { OverviewCards } from "./overview-cards";
import { DashboardCard } from "./dashboard-card";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconClipboardList, IconCircleCheck, IconFileDescription, IconAlertTriangle, IconClock,
  IconIdBadge2, IconWalk, IconCar, IconCalendarEvent, IconTool, IconUserCheck,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { exportDashboard, heading, header, type ExportFormat } from "@/lib/client/dashboard-export";
import type { OperationsData } from "@/lib/server/operations-overview";
import { OverviewFilters, type OverviewScope } from "./overview-filters";
import s from "./property-dashboard.module.css";
import o from "./operations-dashboard.module.css";

type Report = OperationsData["report"];
type Grid = Extract<Report,{kind:"maintenance"}>["floors"];
type Counts = Report["distribution"];
const colors = ["var(--ayer-accent)","var(--mantine-color-apex-3)","#f1bd73","#a8a7ad","#748bad","#8e68a1"];
const translations: Record<string,string> = {
  "Maintenance Dashboard":"ပြုပြင်ထိန်းသိမ်းမှု ဒက်ရှ်ဘုတ်","Visitor Dashboard":"ဧည့်သည် ဒက်ရှ်ဘုတ်",
  "Service requests":"ဝန်ဆောင်မှု တောင်းဆိုချက်များ","Completed":"ပြီးစီး","Open":"ဆောင်ရွက်ရန်","Overdue":"ရက်လွန်",
  "Avg resolution":"ပျမ်းမျှကြာချိန်","All-period backlog":"ဆောင်ရွက်ရန်ကျန်ရှိမှု","Unassigned":"တာဝန်မပေးရသေး",
  "Service requests by location":"နေရာအလိုက် တောင်းဆိုမှုများ","Residential service requests":"လူနေခန်း ပြုပြင်ရန် တောင်းဆိုမှုများ",
  "Request status":"တောင်းဆိုမှုအခြေအနေ","Preventive maintenance":"ကြိုတင်ပြုပြင်ထိန်းသိမ်းမှု","Recurring issues":"ထပ်တလဲလဲဖြစ်သော ပြဿနာများ",
  "Total Visitor Records":"ဧည့်သည်မှတ်တမ်းစုစုပေါင်း","Walk-in Visitors":"လမ်းလျှောက်လာသူများ","Vehicle Visitors":"ကားဖြင့်လာသူများ",
  "Active Visitors":"လက်ရှိ ဧည့်သည်များ","In progress":"ဆောင်ရွက်ဆဲ",
  "Busiest day":"ဧည့်သည်အများဆုံးရက်","Peak hour":"ဧည့်သည်အများဆုံးအချိန်",
  "Invited visitors by floor":"အထပ်အလိုက် ဖိတ်ကြားဧည့်သည်များ","Visitor activity by unit":"အခန်းအလိုက် ဧည့်သည်များ",
  "Daily Visitor Trend":"နေ့အလိုက် ဧည့်သည်မှတ်တမ်း","Peak Hours":"အချိန်အလိုက် လာရောက်မှု",
  "Face vs LPR":"မျက်နှာနှင့် ကားနံပါတ် မှတ်တမ်းအချိုး","Recent VIP Visitors":"နောက်ဆုံးလာရောက်သော VIP ဧည့်သည်များ",
  "Visitor":"ဧည့်သည်","Method":"မှတ်တမ်းနည်းလမ်း","Time":"အချိန်","Status":"အခြေအနေ","Records":"မှတ်တမ်း",
  "No records for this period.":"ဤကာလအတွင်း မှတ်တမ်းမရှိပါ။",
};
function download(data: OperationsData,scope: OverviewScope, format: ExportFormat) {
  const r=data.report;
  const table=(label:string,g:Grid)=>[[],{ csv: [label] },header(label, ...g.headers),...g.rows,...(g.totals?[g.totals]:[])];
  const counts = (sheet: string, field: string) => ({ ...header(sheet, field, "Count"), csv: [sheet] });
  return exportDashboard(format, [
    heading(r.kind==="maintenance"?"Maintenance Dashboard":"Visitor Dashboard", { Start: scope.start, End: scope.end }),["Tower",data.buildings.find(t=>t.id===scope.tower)?.name??"All","Floor",scope.floor||"All"],
    ...r.cards.map(c=>[c.label,c.value,c.note??""]),
    ...r.strip.map(([label,value]) => ({
      fields: { [r.kind === "maintenance" ? "Backlog: " + label : label]: value }, csv: [label,value],
    })),
    [], r.kind === "maintenance" ? counts("Request status", "Status") : counts("Face vs LPR", "Method"),
    ...r.distribution,
    ...(r.kind==="maintenance"?[...table("Residential service requests",r.floors),...table("Service requests by location",r.locations),
      ...(r.preventive?[[],counts("Preventive maintenance","Status"),...r.preventive]:[]),[],counts("Recurring issues","Issue"),...r.recurring]:
      [...table("Invited visitors by floor",r.floors),...table("Visitor activity by unit",r.activity),[],header("Daily visitors","Date","Visitor records"),...r.daily,[],header("Hourly visitors","Hour","Visitor records"),...r.hourly,
        [],{csv:["Recent Visitors"]},header("Recent visitors","Visitor","Method","Time","Status"),...r.recent.map(v=>[v.name,v.method,v.time,v.status])]),
    {...header("Notes","Note"), csv: []},...r.notes.map(note=>[note]),
  ],scope.end,r.kind);
}

function DataTable({label,grid,heat=false,empty,fit=true}:{label:string;grid:Grid;heat?:boolean;empty:string;fit?:boolean}) {
  const peak=Math.max(1,...grid.rows.flatMap(row=>row.slice(1,grid.totals && grid.headers.at(-1)==="Total"?-1:undefined).map(Number).filter(Number.isFinite)));
  return <ResponsiveDataTable<{ cells: Grid["rows"][number]; index: number }> fitContainer={fit} emptyInTable label={label}
    rows={grid.rows.map((cells,index)=>({cells,index}))} rowKey={row=>row.index}
    message={!grid.rows.length ? empty : undefined}
    columns={grid.headers.map((header,i)=>({
      key: String(i), label: header, footer: grid.totals?.[i],
      cellStyle: ({cells}) => {
        const value = cells[i];
        return heat && i > 0 && header !== "Total" && typeof value === "number" && value > 0
          ? {background: "rgb(210 23 69 / "+(.05+.38*value/peak)+")"} : undefined;
      },
      render: ({cells}) => cells[i],
    }))}
  />;
}

function VisitorChart({items,empty,label}:{items:Counts;empty:string;label:string}) {
  if(!items.some(([,count])=>count)) return <p className={o.empty}>{empty}</p>;
  return <ResponsiveContainer width="100%" height={200}>
    <BarChart data={items.map(([time,count])=>({time,count}))} margin={{top:8,right:14,left:0,bottom:0}}>
      <CartesianGrid vertical={false} stroke="var(--line)"/>
      <XAxis dataKey="time" tickFormatter={(value:string)=>value.length===10?value.slice(5):value}
        minTickGap={14} tickLine={false} axisLine={false} fontSize={12}/>
      <YAxis allowDecimals={false} width={38} tickLine={false} axisLine={false} fontSize={12}/>
      <Tooltip cursor={{fill:"var(--tint)"}} contentStyle={{background:"var(--surface)",borderRadius:8}}/>
      <Bar dataKey="count" name={label} fill="var(--ayer-accent)" radius={[4,4,0,0]} maxBarSize={36}/>
    </BarChart>
  </ResponsiveContainer>;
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
  const icons=service?[IconClipboardList,IconCircleCheck,IconFileDescription,IconAlertTriangle,IconClock]:[IconIdBadge2,IconWalk,IconCar,IconUserCheck];
  const serviceColors = ["blue", "green", "amber", "red", "purple"] as const;
  const visitorColors = ["blue", "green", "purple", "teal"] as const;
  const empty=t("No records for this period.");
  const heading=(text:string)=><h2>{t(text)}</h2>;
  return <div className={s.container}>
    <div className={s.page+" "+o.page} aria-busy={query.isFetching}>
      <header>
        <h1>{t(service?"Maintenance Dashboard":"Visitor Dashboard")}</h1>
        {service && <p>{mm?"ပြုပြင်ရန် တောင်းဆိုမှုများ၊ ရက်လွန်နေသော အလုပ်များနှင့် ကြိုတင်ထိန်းသိမ်းရေး အစီအစဉ်များကို ကြည့်ရှုပါ။":"Track service requests, overdue tasks and preventive maintenance."}</p>}
        {!service && <p>{mm?"မျက်နှာနှင့် ကားနံပါတ် မှတ်တမ်းများ၊ ရောက်ရှိချိန်နှင့် လက်ရှိ သက်တမ်းရှိ ဧည့်သည်ကတ်များကို ကြည့်ရှုပါ။":"Review Face and LPR records, visitor trends and active visitor passes."}</p>}
      </header>
      <OverviewFilters scope={scope} setScope={setScope} d={data} mm={mm}
        disabled={!valid||query.isError||query.isPlaceholderData} onExport={format=>download(data,scope,format)}/>
      {!valid?<p role="alert">Select a valid reporting period.</p>:query.isError?<p role="alert">Unable to refresh the report. <button onClick={()=>query.refetch()}>Retry</button></p>:<>
        <div className={o.summarySection}><OverviewCards cards={r.cards.map((card,i)=>({
          icon:icons[i],label:t(card.label),value:card.value.toLocaleString("en"),href:card.href,
          iconColor: service ? serviceColors[i] : visitorColors[i],
          note:card.note, ...(service ? {} : { tone:"info" }),
        }))} showChevron /></div>
        <div className={o.strip}>
          {service&&heading("All-period backlog")}
          {r.strip.map(([label,value])=><span key={label}>{t(label)} <b>{value.toLocaleString("en")}</b></span>)}
        </div>
        {r.kind==="maintenance"?<>
          <div className={o.location}>
            <DashboardCard className={o.tablePanel} headerClassName={o.tableHeader} title={t("Service requests by location")}><DataTable label={t("Service requests by location")} grid={r.locations} heat empty={empty} fit={false}/></DashboardCard>
            <DashboardCard className={o.tablePanel} headerClassName={o.tableHeader} title={t("Residential service requests")}><DataTable label={t("Residential service requests")} grid={r.floors} heat empty={empty} fit={false}/></DashboardCard>
          </div>
          <div className={o.bottom}>
            <DashboardCard title={t("Request status")}><Distribution items={r.distribution.length?r.distribution:[["Pending",0],["In Progress",0],["Completed",0],["Cancelled",0]]}/></DashboardCard>
            {r.preventive&&<DashboardCard title={t("Preventive maintenance")}>{r.preventive.map(([label,v],i)=>{
              const Icon=[IconCalendarEvent,IconCircleCheck,IconClock,IconAlertTriangle][i];
              return <Link className={o.row} key={label} href="/dashboard/maintenance/preventive" prefetch={false}><Icon/>{t(label)}<b>{v}</b></Link>;
            })}</DashboardCard>}
            <DashboardCard title={t("Recurring issues")}>{r.recurring.length?r.recurring.map(([label,v])=><div className={o.row} key={label}><IconTool/>{label}<b>{v}</b></div>):<p className={o.empty}>No repeated service categories for this period.</p>}</DashboardCard>
          </div>
        </>:<>
          <div className={o.activity}>
            <DashboardCard className={o.tablePanel} headerClassName={o.tableHeader} title={t("Invited visitors by floor")}><DataTable label={t("Invited visitors by floor")} grid={r.floors} heat empty={empty} fit={false}/></DashboardCard>
            <DashboardCard className={o.tablePanel} headerClassName={o.tableHeader} title={t("Visitor activity by unit")}><DataTable label={t("Visitor activity by unit")} grid={r.activity} empty={empty} fit={false}/>{r.highlight&&<p className={o.highlight}>{r.highlight}</p>}</DashboardCard>
          </div>
          <div className={o.activity}>
            <DashboardCard title={t("Daily Visitor Trend")}><VisitorChart items={r.daily} empty={empty} label={t("Records")}/></DashboardCard>
            <DashboardCard title={t("Peak Hours")}><VisitorChart items={r.hourly} empty={empty} label={t("Records")}/></DashboardCard>
          </div>
          <div className={o.visits}>
            <DashboardCard title={t("Face vs LPR")}><Distribution items={r.distribution}/></DashboardCard>
            <DashboardCard className={o.tablePanel} headerClassName={o.tableHeader} title={t("Recent VIP Visitors")}>
              <ResponsiveDataTable emptyInTable label={t("Recent VIP Visitors")} rows={r.recent} rowKey={v=>v.id}
                message={r.recent.length?undefined:empty} columns={[
                  {key:"name",label:t("Visitor"),render:v=><Link className={o.guest} href={"/dashboard/visitors/vip-visitor/"+v.id}>
                    <Avatar size={36} radius="sm" color="red" src={v.hasImage?"/api/vip-requests/"+v.id+"/image":null} alt=""/>{v.name}</Link>},
                  {key:"method",label:t("Method"),render:v=>v.method},
                  {key:"time",label:t("Time"),render:v=><>{v.time.slice(0,10)}<small>{v.time.slice(11)}</small></>},
                  {key:"status",label:t("Status"),render:v=><ListStatusBadge status={v.status}>{v.status}</ListStatusBadge>},
                ]}/>
            </DashboardCard>
          </div>
        </>}
      </>}
    </div>
  </div>;
}
