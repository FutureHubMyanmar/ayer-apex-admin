"use client";

import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";

import { OverviewCards } from "./overview-cards";
import { DashboardCard } from "./dashboard-card";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconArrowRight, IconArrowsLeftRight, IconCircleCheck, IconFileDescription,
  IconFilePlus, IconSend, IconUsers, IconUsersGroup,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { OverviewFilters } from "./overview-filters";
import { api } from "@/lib/client/api";
import { exportDashboard, heading, header, type ExportFormat } from "@/lib/client/dashboard-export";
import type { ResidentData } from "@/lib/server/resident-overview";
import s from "./resident-dashboard.module.css";

type Dates = {start:string;end:string};
type Scope = Dates & {tower:string;type:string};
type Tower = ResidentData["towers"][number];
const path="/dashboard/residents";
const directory=path+"/directory";
const movePath=path+"/move-in-out";
const total=(t:Tower)=>t.owners+t.tenants+t.other;
const series = [
  {key:"owners",label:"Owner",color:"var(--owner)"},
  {key:"tenants",label:"Tenant",color:"var(--tenant)"},
  {key:"other",label:"Other",color:"var(--other)"},
] as const;

function Charts({towers,mm}:{towers:Tower[];mm:boolean}) {
  const values=series.map(item=>({...item,value:towers.reduce((n,t)=>n+t[item.key],0)}))
    .filter(item=>item.key!=="other"||item.value);
  const size=values.reduce((n,item)=>n+item.value,0);
  const maximum=Math.max(1,...towers.flatMap(t=>values.map(v=>t[v.key])));
  const step=Math.max(1,Math.ceil((maximum+1)/6));
  const limit=step*6;
  let angle=0;
  const stops=values.map(item=>{
    const start=angle;
    angle+=size?360*item.value/size:0;
    return item.color+" "+start+"deg "+angle+"deg";
  });
  return <div className={s.charts}>
    <DashboardCard title={mm?"တာဝါအလိုက် နေထိုင်သူများ":"Resident distribution by tower"} headerClassName={s.cardHeader}
      action={<div className={s.legend}>{values.map(v=><span key={v.key}><i style={{background:v.color}}/>{v.label}</span>)}</div>}>
      <div className={s.plot}>
        {towers.map(t=><div className={s.tower} key={t.name}>
          <div><b>{t.name}</b><span>Total: {total(t)}</span></div>
          <div className={s.bars}>{values.map(v=><div key={v.key} aria-label={t.name+" "+v.label+" "+t[v.key]}
            style={{background:v.color,width:100*t[v.key]/limit+"%"}}><span>{t[v.key]}</span></div>)}</div>
        </div>)}
        <div className={s.axis}>{Array.from({length:7},(_,i)=><span key={i}>{i*step}</span>)}</div>
        <div className={s.caption}>{mm?"နေထိုင်သူဦးရေ":"Number of residents"}</div>
      </div>
    </DashboardCard>
    <DashboardCard title={mm?"အိမ်ရှင် / အိမ်ငှား အချိုး":"Owner / tenant mix"} headerClassName={s.cardHeader}>
      <div className={s.mix}>
        <div className={s.ring} style={{background:size?"conic-gradient("+stops.join(",")+")":"#e8e8e8"}}>
          <div><strong>{size}</strong>{mm?"နေထိုင်သူများ":"Residents"}</div>
        </div>
        <div>{values.map(v=><p key={v.key}><i style={{background:v.color}}/>{v.label}: {v.value} ({size?(v.value*100/size).toFixed(1):"0.0"}%)</p>)}</div>
      </div>
    </DashboardCard>
  </div>;
}

function initials(name:string) {
  return name.trim().split(/\s+/).slice(0,2).map(v=>Array.from(v)[0]).join("").toUpperCase();
}

export function ResidentDashboard({initial,dates}:{initial:ResidentData;dates:Dates}) {
  const {lang}=useTranslation();
  const mm=lang==="mm";
  const [scope,setScope]=useState<Scope>({...dates,tower:"",type:""});
  const [search,setSearch]=useState("");
  const {start,end,tower,type}=scope;
  const valid=!!start&&!!end&&start<=end;
  const query=useQuery({
    queryKey:["resident-overview",scope],
    queryFn:({signal})=>api<ResidentData>("/api/dashboard/residents?"+new URLSearchParams(scope),{signal}),
    initialData:!tower&&!type&&start===dates.start&&end===dates.end?initial:undefined,
    placeholderData:prev=>prev,enabled:valid,staleTime:20000,refetchInterval:60000,retry:1,
  });
  const d=query.data??initial;
  const owners=d.towers.reduce((n,t)=>n+t.owners,0);
  const tenants=d.towers.reduce((n,t)=>n+t.tenants,0);
  const family=d.towers.reduce((n,t)=>n+t.family,0);
  const count=d.directory.length;
  const other=count-owners-tenants;
  const term=search.trim().toLowerCase();
  const matches=d.directory.filter(row=>[row.name,row.unit,row.tower,row.floor,row.type].some(v=>v.toLowerCase().includes(term)));
  const period=mm?"ရွေးချယ်ထားသောကာလ":"Selected period";
  const stats=[
    {icon:IconUsers,iconColor:"blue" as const,label:mm?"လက်ရှိနေထိုင်သူများ":"Active resident records",value:count,note:owners+" owners · "+tenants+" tenants"+(other?" · "+other+" other":""),href:directory},
    {icon:IconUsersGroup,iconColor:"green" as const,label:mm?"မိသားစုဝင်များ":"Linked family members",value:family,note:"Active: "+d.activeFamily,href:path+"/family"},
    {icon:IconFilePlus,iconColor:"purple" as const,label:mm?"နေထိုင်သူအသစ်":"New resident records",value:d.created,note:period,href:directory},
    {icon:IconArrowsLeftRight,iconColor:"amber" as const,label:mm?"အပြောင်းအရွှေ့ တောင်းဆိုမှုများ":"Move requests created",value:d.moves,note:period,href:movePath},
  ];
  function download(format: ExportFormat) {
    return exportDashboard(format, [
      heading("Resident Dashboard", { Start: start, End: end }),["Tower",d.buildings.find(b=>b.id===tower)?.name??"All","Resident type",d.types.find(t=>t.id===type)?.name??"All"],
      ...stats.map(c=>[c.label,c.value,c.note]),["Completed moves (all time)",d.completed],...d.moveTypes,
      [],header("Tower totals", "Tower","Primary residents","Owners","Tenants","Other","Linked family members"),
      ...d.towers.map(t=>[t.name,total(t),t.owners,t.tenants,t.other,t.family]),["Total",count,owners,tenants,other,family],
      [],header("Residents", "Resident","Tower","Floor","Unit","Type","Status"),
      ...matches.map(r=>[r.name,r.tower,r.floor,r.unit,r.type,r.status]),
    ],end,"residents");
  }
  return <div className={s.container}>
    <div className={s.page} aria-busy={query.isFetching}>
      <header className={s.line}>
        <div><h1>{mm?"နေထိုင်သူ ဒက်ရှ်ဘုတ်":"Resident Dashboard"}</h1>
          <p>{mm?"နေထိုင်သူ၊ မိသားစုနှင့် အပြောင်းအရွှေ့မှတ်တမ်းများ":"Resident demographics, household records and move activity."}</p></div>
      </header>
      <OverviewFilters resident scope={scope} setScope={setScope} d={d} mm={mm}
        disabled={!valid || query.isPlaceholderData || query.isError} onExport={download} />
      {!valid && <p role="alert">Choose a start date on or before the end date.</p>}
      {valid && query.isError && <p role="alert">
        {mm?"နေထိုင်သူမှတ်တမ်းများကို ရယူ၍မရပါ။":"Could not refresh resident records."}{" "}
        <button type="button" onClick={()=>query.refetch()} disabled={query.isFetching}>{mm?"ပြန်ကြိုးစားရန်":"Retry"}</button>
      </p>}
      {valid && !query.isError && <>
        <div className={s.summarySection}><OverviewCards cards={stats} showChevron /></div>
        <Charts towers={d.towers} mm={mm}/>
        <div className={s.details}>
          <DashboardCard title={mm?"တာဝါအလိုက် အိမ်ထောင်စုများ":"Household records by tower"} className={s.tablePanel} headerClassName={s.tableHeader}>
            <ResponsiveDataTable fitContainer label={mm?"တာဝါအလိုက် အိမ်ထောင်စုများ":"Household records by tower"}
              rows={d.towers} rowKey={tower=>tower.name} columns={[
                {key:"tower",label:"Tower",render:t=>t.name,footer:"Total"},
                {key:"primary",label:"Primary residents",render:total,footer:count},
                {key:"family",label:"Linked family members",render:t=>t.family,footer:family},
              ]} />
            <small className={s.tableNote}>Registered records, not actual occupancy.</small>
          </DashboardCard>
          <DashboardCard title={mm?"အဝင် / အထွက် တောင်းဆိုချက်များ":"Move-in / Move-out requests"} headerClassName={s.cardHeader}>
            <div className={s.moves}>
              <div><IconCircleCheck/><div><strong>{d.completed}</strong>Completed<small>(All time)</small></div></div>
              <div><IconSend/><div><strong>{d.moves}</strong>New<small>(Selected period)</small></div></div>
              <div>{d.moves?d.moveTypes.map(([label,n])=><span key={label}>{label} · <b>{n}</b></span>):<><IconFileDescription/><p>No move requests created in selected period.</p></>}
                <Link href={movePath} prefetch={false}>View move requests <IconArrowRight/></Link>
              </div>
            </div>
            {type&&<small>Type filter matches requests by resident name and unit. Unmatched or ambiguous requests are excluded.</small>}
          </DashboardCard>
        </div>
        <ResourceListPanel title={mm?"နေထိုင်သူစာရင်း အကျဉ်း":"Resident directory (preview)"}
          search={search} onSearchChange={setSearch} showFilters={false} showExport={false}
          exportSource={{ rows: matches.slice(0,4), columns: ["name","tower","floor","unit","type","status"] }}
          toolbarAction={<Link href={directory} prefetch={false}>See more <IconArrowRight/></Link>}>
          <ResponsiveDataTable label={mm?"နေထိုင်သူစာရင်း အကျဉ်း":"Resident directory (preview)"}
            rows={matches.slice(0,4)} rowKey={r=>r.id}
            message={!matches.length ? "No matching resident records." : undefined}
            columns={[
              {key:"resident",label:"Resident",render:r=><Link className={s.person} href={directory+"/"+encodeURIComponent(r.id)} prefetch={false}><span>{initials(r.name)}</span>{r.name}</Link>},
              {key:"tower",label:"Tower",render:r=>r.tower},
              {key:"floor",label:"Floor",render:r=>r.floor},
              {key:"unit",label:"Unit",render:r=>r.unit},
              {key:"type",label:"Type",render:r=>r.type},
              {key:"status",label:"Status",render:r=><b className={s.status}>{r.status}</b>},
            ]} />
        </ResourceListPanel>
      </>}
    </div>
  </div>;
}
