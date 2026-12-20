"use client";

import { OverviewCards } from "./overview-cards";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  IconFileInvoice, IconCoins, IconWallet, IconAlertTriangle,
  IconReceipt, IconArrowsExchange, IconArrowBackUp,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { appDayjs } from "@/lib/date-time";
import { api } from "@/lib/client/api";
import { exportCsv } from "@/lib/client/dashboard-csv";
import { menuDashboards, type DashboardSource } from "@/lib/menu-dashboards";
import type { BillingData } from "@/lib/server/billing-overview";
import { OverviewFilters, type OverviewScope } from "./overview-filters";
import { ElectricityGauges } from "./electricity-gauges";
import s from "./property-dashboard.module.css";
import b from "./billing-dashboard.module.css";

const Reports = dynamic(()=>import("./menu-dashboard").then(m=>m.MenuDashboardView));
const compact = new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:2});
const number = new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const path = "/dashboard/billing/";
const attention = [
  {label:"Overdue units",key:"allUnits",icon:IconAlertTriangle,href:"invoice"},
  {label:"Invoices awaiting payment review",key:"review",icon:IconReceipt,href:"payments"},
  {label:"Unmatched payments",key:"unmatched",icon:IconArrowsExchange,href:"payments"},
  {label:"Pending refunds",key:"refunds",icon:IconArrowBackUp,href:"refunds"},
] as const;
const recentHeaders=["Unit","Resident","Type","Amount","Method","Date","Status"];
function download(d:BillingData,scope:OverviewScope) {
  exportCsv([
    ["Billing & Finance Dashboard",d.name,d.currency],["Start",scope.start,"End",scope.end],
    ["Tower",d.buildings.find(t=>t.id===scope.tower)?.name??"All","Floor",scope.floor||"All"],
    ["Invoices",d.count],["Billed",d.billed],["Collected",d.collected],
    ["Outstanding",d.outstanding],["Overdue",d.overdue],["Overdue units",d.units],
    ["All-period outstanding",d.allOutstanding],["All-period overdue",d.allOverdue],
    [],["Invoice month","Billed","Collected by "+scope.end],...d.trend.map(m=>[m.month,m.billed,m.collected]),
    [],["Category","Billed"],...d.categories.map(c=>[c.label,c.value]),
    [],["Requires attention","Count"],...attention.map(a=>[a.label,d[a.key]]),
    [],recentHeaders,...d.recent.map(p=>[p.unit,p.resident,p.type,p.amount,p.method,p.date,p.status]),
  ],scope.end,"billing");
}

function Monthly({data,end}:{data:BillingData;end:string}) {
  const max=Math.max(1,...data.trend.map(m=>m.billed));
  const scale=max>=1e6?1e6:max>=1000?1000:1;
  const unit=data.currency+(scale===1e6?" M":scale===1000?" K":"");
  const step=10**Math.floor(Math.log10(max/5));
  const limit=Math.ceil(max/5/step)*step*5;
  const label=(v:number)=>Number((v/scale).toFixed(2));
  const last=appDayjs(end);
  return <section>
    <div className={b.chartHeader}>
      <h2>Monthly billing &amp; collection ({unit})</h2>
      <div className={b.legend}><span>Billed</span><span>Collected</span></div>
    </div>
    <div className={b.monthly}>
      {Array.from({length:6},(_,i)=><div key={i} className={b.gridline} style={{bottom:20*i+"%"}}><span>{label(limit*i/5)}</span></div>)}
      {data.trend.map((m,i)=><div key={m.month} className={b.month}>
        {(["billed","collected"] as const).map(k=>
          <div key={k} style={{height:100*m[k]/limit+"%"}} title={m.month+" "+k+" · "+data.currency+" "+number.format(m[k])}>
            <span>{label(m[k])}</span>
          </div>)}
        <b>{appDayjs(m.month+"-01").format("MMM")}{i===5&&last.date()<last.daysInMonth()?" 1–"+last.date():""}</b>
      </div>)}
    </div>
  </section>;
}

function Collection({d}:{d:BillingData}) {
  const parts=[
    {label:"Collected",value:d.collected,color:"var(--received)"},
    {label:"Not yet due",value:Math.max(0,d.outstanding-d.overdue),color:"#c8c8ca"},
    {label:"Overdue",value:d.overdue,color:"var(--red)"},
  ];
  let angle=0;
  const stops=parts.map(p=>{
    const start=angle;
    angle+=d.billed?360*p.value/d.billed:0;
    return p.color+" "+start+"deg "+angle+"deg";
  });
  return <section><h2>Collection status</h2>
    <div className={b.collection}>
      <div className={b.ring} style={{background:d.billed?"conic-gradient("+stops.join(",")+")":"var(--line)"}}>
        <strong>{d.billed?(100*d.collected/d.billed).toFixed(1)+"%":"—"}</strong>
      </div>
      <div>{parts.map(p=><div key={p.label} className={b.item} title={d.currency+" "+number.format(p.value)}>
        <i style={{background:p.color}}/>{p.label}<b>{compact.format(p.value)}</b>
      </div>)}</div>
    </div>
  </section>;
}

export function BillingDashboard({initial,dates,sources}:{initial:BillingData;dates:{start:string;end:string};sources:DashboardSource[]}) {
  const {lang}=useTranslation();
  const mm=lang==="mm";
  const [expanded,setExpanded]=useState(false);
  const [scope,setScope]=useState<OverviewScope>({...dates,tower:"",floor:""});
  const {start,end,tower,floor}=scope;
  const valid=!!start&&!!end&&start<=end;
  const query=useQuery({
    queryKey:["billing-overview",scope],
    queryFn:({signal})=>api<BillingData>("/api/dashboard/billing?"+new URLSearchParams(scope),{signal}),
    initialData:!tower&&!floor&&start===dates.start&&end===dates.end?initial:undefined,
    enabled:valid,placeholderData:previous=>previous,staleTime:20000,refetchInterval:60000,retry:1,
  });
  const d=query.data??initial;
  const money=(amount:number)=>d.currency+" "+compact.format(amount);
  const peak=Math.max(1,...d.categories.map(c=>Math.abs(c.value)));
  const cards=[
    {icon:IconFileInvoice,label:mm?"စုစုပေါင်း ဘေလ်":"Total billed",value:d.billed,note:d.count+" "+(d.count===1?"invoice":"invoices"),href:"invoice"},
    {icon:IconCoins,label:mm?"ကောက်ခံရရှိငွေ":"Collected",value:d.collected,note:d.billed?(100*d.collected/d.billed).toFixed(1)+"% of billed":"No invoices billed",href:"payments"},
    {icon:IconWallet,label:mm?"ကျန်ငွေ":"Outstanding",value:d.outstanding,note:"Includes overdue",href:"invoice"},
    {icon:IconAlertTriangle,label:mm?"ရက်လွန်ငွေ":"Overdue",value:d.overdue,note:d.units+" "+(d.units===1?"unit":"units"),href:"invoice"},
  ];
  return <div className={s.container+" "+b.root} data-dashboard-overview>
    <div className={s.page+" "+b.page} aria-busy={query.isFetching}>
      <div>
        <header><h1>{mm?"ငွေတောင်းခံမှုနှင့် ဘဏ္ဍာရေး":"Billing & Finance Dashboard"}</h1></header>
        <p className={b.subtitle}>{mm?"အခန်းအားလုံး၏ ဘေလ်၊ ကောက်ခံရရှိငွေနှင့် ကျန်ငွေများ":"Monitor billing, collections and outstanding amounts for all units."}</p>
      </div>
      <OverviewFilters scope={scope} setScope={setScope} d={d} mm={mm} disabled={!valid||query.isError||query.isPlaceholderData} onExport={()=>download(d,scope)}/>
      {!valid?<p role="alert">Select a valid reporting period.</p>:query.isError?<p role="alert">Unable to refresh billing data. <button onClick={()=>query.refetch()}>Retry</button></p>:<>
        <OverviewCards cards={cards.map(({icon,label,value,note,href})=>({
          icon,label,value:money(value),description:note,href:path+href,title:d.currency+" "+number.format(value),
        }))} />
        <div className={b.strip}><span>All periods · Outstanding {money(d.allOutstanding)}</span>
          <span>Overdue {money(d.allOverdue)}</span><span>As of {appDayjs(end).format("DD MMM YYYY")}</span></div>
        <div className={b.charts}><Monthly data={d} end={end}/><Collection d={d}/></div>
        <div className={b.split}>
          <section><h2>Billed by category</h2>
            {d.categories.length?<div className={b.category}>{d.categories.map(c=>
              <div key={c.label} title={d.currency+" "+number.format(c.value)}>
                <span>{c.label}</span><div><div style={{width:100*Math.abs(c.value)/peak+"%"}}><b>{compact.format(c.value)}</b></div></div>
              </div>)}</div>:<p className={s.empty}>No invoices issued in the selected period.</p>}
          </section>
          <section><h2>Requires attention</h2>
            {attention.map(({label,key,icon:Icon,href})=><Link className={b.item} key={key} href={path+href} prefetch={false}>
              <Icon size={21} stroke={1.6}/>{label}<b>{d[key]}</b>
            </Link>)}
          </section>
        </div>
        <section><h2>Recent payments</h2>
          <div className={s.scroll}><table className={b.payments}>
            <thead><tr>{recentHeaders.map(h=><th key={h}>{h==="Amount"?"Amount ("+d.currency+")":h}</th>)}</tr></thead>
            <tbody>{d.recent.map((p,i)=><tr key={i}>
              <th scope="row">{p.unit}</th><td>{p.resident}</td><td>{p.type}</td><td>{number.format(p.amount)}</td>
              <td>{p.method}</td><td>{appDayjs(p.date).format("DD MMM YYYY")}</td>
              <td><span data-paid={p.status==="Completed"}>{p.status==="Completed"?"Paid":p.status}</span></td>
            </tr>)}
            {!d.recent.length&&<tr><td colSpan={7}>No payments through this date.</td></tr>}</tbody>
          </table></div>
        </section>
        <small>Collections are grouped by invoice month through the end date. Recent payments and review counts include earlier periods. Unmatched payments have no linked bill.</small>
      </>}
    </div>
    <div className={b.electricity}>
        <ElectricityGauges language={lang} linkToRecords liveMeter solidScope compact showHeader />
      </div>
    <div className={s.page+" "+b.links}>
      <nav>
        <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?"Hide":"Show"} additional billing reports</button>
        <Link href={path+"invoice"}>Invoices</Link><Link href={path+"payments"}>Payments</Link><Link href={path+"reports"}>Financial reports</Link>
      </nav>
    </div>
    {expanded&&<Reports menu="billing" config={menuDashboards.billing} sources={sources} includeElectricity={false}/>}
  </div>;
}
