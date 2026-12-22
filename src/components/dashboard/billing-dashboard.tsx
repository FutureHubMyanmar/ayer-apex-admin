"use client";

import { OverviewCards } from "./overview-cards";
import { DashboardCard } from "./dashboard-card";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconFileInvoice, IconCoins, IconWallet, IconAlertTriangle,
  IconReceipt, IconArrowsExchange, IconArrowBackUp, IconArrowRight,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { appDayjs } from "@/lib/date-time";
import { api } from "@/lib/client/api";
import { exportDashboard, heading, header, type ExportFormat } from "@/lib/client/dashboard-export";
import type { BillingData } from "@/lib/server/billing-overview";
import { OverviewFilters, type OverviewScope } from "./overview-filters";
import { ElectricityGauges } from "./electricity-gauges";
import s from "./property-dashboard.module.css";
import b from "./billing-dashboard.module.css";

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
function download(d:BillingData,scope:OverviewScope, format: ExportFormat) {
  return exportDashboard(format, [
    heading("Billing & Finance Dashboard", { Currency: d.currency }),["Start",scope.start,"End",scope.end],
    ["Tower",d.buildings.find(t=>t.id===scope.tower)?.name??"All","Floor",scope.floor||"All"],
    ["Total billed",d.totalBilled],["Collected from paid invoices",d.paidInvoices],
    ["Bills issued in the selected period",d.count],["Billed in the selected period",d.billed],
    ["Selected-period outstanding",d.outstanding],["Overdue",d.overdue],["Overdue units",d.units],
    ["All-period outstanding",d.allOutstanding],["All-period overdue",d.allOverdue],
    [],header("Monthly billing", "Bill month","Billed","Collected by "+scope.end),...d.trend.map(m=>[m.month,m.billed,m.collected]),
    [],header("Categories", "Category","Billed"),...d.categories.map(c=>[c.label,c.value]),
    [],header("Requires attention", "Requires attention","Count"),...attention.map(a=>[a.label,d[a.key]]),
    [],header("Recent payments", ...recentHeaders),...d.recent.map(p=>[p.unit,p.resident,p.type,p.amount,p.method,p.date,p.status]),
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
  return <DashboardCard title={`Monthly billing & collection (${unit})`} headerClassName={b.chartHeader}
    action={<div className={b.legend}><span>Billed</span><span>Collected</span></div>}>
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
  </DashboardCard>;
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
  return <DashboardCard title="Collection status">
    <div className={b.collection}>
      <div className={b.ring} style={{background:d.billed?"conic-gradient("+stops.join(",")+")":"var(--line)"}}>
        <strong>{d.billed?(100*d.collected/d.billed).toFixed(1)+"%":"—"}</strong>
      </div>
      <div>{parts.map(p=><div key={p.label} className={b.item} title={d.currency+" "+number.format(p.value)}>
        <i style={{background:p.color}}/>{p.label}<b>{compact.format(p.value)}</b>
      </div>)}</div>
    </div>
  </DashboardCard>;
}

export function BillingDashboard({initial,dates}:{initial:BillingData;dates:{start:string;end:string}}) {
  const {lang}=useTranslation();
  const mm=lang==="mm";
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
  const recentPayments=d.recent.map((payment,index)=>({...payment, rowId:index}));
  const cards=[
    {icon:IconFileInvoice,iconColor:"blue" as const,label:mm?"စုစုပေါင်း ဘေလ်":"Total billed",value:d.totalBilled,note:mm?"ရရှိငွေ + ကျန်ငွေ":"Collected + outstanding",href:"invoice"},
    {icon:IconCoins,iconColor:"green" as const,label:mm?"ကောက်ခံရရှိငွေ":"Collected",value:d.paidInvoices,note:mm?"ပေးချေပြီး ဘေလ်များ":"Paid invoices",href:"invoice"},
    {icon:IconWallet,iconColor:"amber" as const,label:mm?"ကျန်ငွေ":"Outstanding",value:d.allOutstanding,note:mm?"??????????":"All periods",href:"invoice"},
    {icon:IconAlertTriangle,iconColor:"red" as const,label:mm?"ရက်လွန်ငွေ":"Overdue",value:d.overdue,note:d.units+" "+(d.units===1?"unit":"units"),href:"invoice"},
  ];
  return <div className={s.container+" "+b.root} data-dashboard-overview>
    <div className={s.page+" "+b.page} aria-busy={query.isFetching}>
      <div>
        <header><h1>{mm?"ငွေတောင်းခံမှုနှင့် ဘဏ္ဍာရေး":"Billing & Finance Dashboard"}</h1></header>
        <p className={b.subtitle}>{mm?"အခန်းအားလုံး၏ ဘေလ်၊ ကောက်ခံရရှိငွေနှင့် ကျန်ငွေများ":"Includes invoices and separately billed utilities, maintenance, parking and late fees."}</p>
      </div>
      <OverviewFilters scope={scope} setScope={setScope} d={d} mm={mm} disabled={!valid||query.isError||query.isPlaceholderData} onExport={format=>download(d,scope,format)}/>
      {!valid?<p role="alert">Select a valid reporting period.</p>:query.isError?<p role="alert">Unable to refresh billing data. <button onClick={()=>query.refetch()}>Retry</button></p>:<>
        <div className={s.summarySection}><OverviewCards cards={cards.map(({value,href,...card})=>({
          ...card,value:money(value),href:path+href,title:d.currency+" "+number.format(value),
        }))} showChevron /></div>
      </>}
      <div className={b.electricity}>
        <ElectricityGauges language={lang} linkToRecords liveMeter solidScope compact showHeader />
      </div>
      {valid&&!query.isError&&<>
        <div className={b.strip}><span>All periods · Outstanding {d.currency} {number.format(d.allOutstanding)}</span>
          <span>Overdue {d.currency} {number.format(d.allOverdue)}</span><span>As of {appDayjs(end).format("DD MMM YYYY")}</span></div>
        <div className={b.charts}><Monthly data={d} end={end}/><Collection d={d}/></div>
        <div className={b.split}>
          <DashboardCard title="Billed by category">
            {d.categories.length?<div className={b.category}>{d.categories.map(c=>
              <div key={c.label} title={d.currency+" "+number.format(c.value)}>
                <span>{c.label}</span><div><div style={{width:100*Math.abs(c.value)/peak+"%"}}><b>{compact.format(c.value)}</b></div></div>
              </div>)}</div>:<p className={s.empty}>No bills issued in the selected period.</p>}
          </DashboardCard>
          <DashboardCard title="Requires attention">
            {attention.map(({label,key,icon:Icon,href})=><Link className={b.item} key={key} href={path+href} prefetch={false}>
              <Icon size={21} stroke={1.6}/>{label}<b>{d[key]}</b>
            </Link>)}
          </DashboardCard>
        </div>
        <ResourceListPanel title={mm?"လတ်တလော ငွေပေးချေမှုများ":"Recent payments"}
          search="" onSearchChange={()=>{}} showFilters={false} showExport={false} showSearch={false} showColumns={false}
          exportSource={{rows:recentPayments,columns:["unit","resident","type","amount","method","date","status"]}}
          toolbarAction={<Link className={b.moreLink} href={path+"payments"} prefetch={false}>{mm?"ထပ်ကြည့်ရန်":"See more"} <IconArrowRight size={17} /></Link>}>
          <ResponsiveDataTable label={mm?"လတ်တလော ငွေပေးချေမှုများ":"Recent payments"}
            rows={recentPayments} rowKey={payment=>payment.rowId}
            message={!recentPayments.length?"No payments through this date.":undefined}
            columns={[
              {key:"unit",label:"Unit",render:p=>p.unit},
              {key:"resident",label:"Resident",render:p=>p.resident},
              {key:"type",label:"Type",render:p=>p.type},
              {key:"amount",label:"Amount ("+d.currency+")",align:"right",render:p=>number.format(p.amount)},
              {key:"method",label:"Method",render:p=>p.method},
              {key:"date",label:"Date",render:p=>appDayjs(p.date).format("DD MMM YYYY")},
              {key:"status",label:"Status",render:p=><span className={b.paymentStatus} data-paid={p.status==="Completed"}>{p.status==="Completed"?"Paid":p.status}</span>},
            ]} />
        </ResourceListPanel>
      </>}
    </div>
  </div>;
}
