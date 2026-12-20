"use client";

import { OverviewCards } from "./overview-cards";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconArrowRight, IconArrowsLeftRight, IconCircleCheck, IconDownload, IconFileDescription,
  IconFilePlus, IconPlus, IconRefresh, IconSearch, IconSend, IconUsers, IconUsersGroup,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { appDayjs } from "@/lib/date-time";
import { api } from "@/lib/client/api";
import { exportCsv } from "@/lib/client/dashboard-csv";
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
    <section>
      <div className={s.line}>
        <h2>{mm?"တာဝါအလိုက် နေထိုင်သူများ":"Resident distribution by tower"}</h2>
        <div className={s.legend}>{values.map(v=><span key={v.key}><i style={{background:v.color}}/>{v.label}</span>)}</div>
      </div>
      <div className={s.plot}>
        {towers.map(t=><div className={s.tower} key={t.name}>
          <div><b>{t.name}</b><span>Total: {total(t)}</span></div>
          <div className={s.bars}>{values.map(v=><div key={v.key} aria-label={t.name+" "+v.label+" "+t[v.key]}
            style={{background:v.color,width:100*t[v.key]/limit+"%"}}><span>{t[v.key]}</span></div>)}</div>
        </div>)}
        <div className={s.axis}>{Array.from({length:7},(_,i)=><span key={i}>{i*step}</span>)}</div>
        <div className={s.caption}>{mm?"နေထိုင်သူဦးရေ":"Number of residents"}</div>
      </div>
    </section>
    <section>
      <h2>{mm?"အိမ်ရှင် / အိမ်ငှား အချိုး":"Owner / tenant mix"}</h2>
      <div className={s.mix}>
        <div className={s.ring} style={{background:size?"conic-gradient("+stops.join(",")+")":"#e8e8e8"}}>
          <div><strong>{size}</strong>{mm?"နေထိုင်သူများ":"Residents"}</div>
        </div>
        <div>{values.map(v=><p key={v.key}><i style={{background:v.color}}/>{v.label}: {v.value} ({size?(v.value*100/size).toFixed(1):"0.0"}%)</p>)}</div>
      </div>
    </section>
  </div>;
}

function initials(name:string) {
  return name.trim().split(/\s+/).slice(0,2).map(v=>Array.from(v)[0]).join("").toUpperCase();
}

export function ResidentDashboard({initial,dates}:{initial:ResidentData;dates:Dates}) {
  const {lang}=useTranslation();
  const mm=lang==="mm";
  const [preset,setPreset]=useState("month");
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
    {icon:IconUsers,label:mm?"လက်ရှိနေထိုင်သူများ":"Active resident records",value:count,note:owners+" owners · "+tenants+" tenants"+(other?" · "+other+" other":""),href:directory},
    {icon:IconUsersGroup,label:mm?"မိသားစုဝင်များ":"Linked family members",value:family,note:"Active: "+d.activeFamily,href:path+"/family"},
    {icon:IconFilePlus,label:mm?"နေထိုင်သူအသစ်":"New resident records",value:d.created,note:period,href:directory},
    {icon:IconArrowsLeftRight,label:mm?"အပြောင်းအရွှေ့ တောင်းဆိုမှုများ":"Move requests created",value:d.moves,note:period,href:movePath},
  ];
  function choose(value:string) {
    setPreset(value);
    if(value==="custom") return;
    const now=appDayjs();
    const first=value==="today"?now:value==="last"?now.subtract(1,"month").startOf("month"):now.startOf(value==="year"?"year":"month");
    setScope({...scope,start:first.format("YYYY-MM-DD"),end:(value==="last"?first.endOf("month"):now).format("YYYY-MM-DD")});
  }
  function download() {
    exportCsv([
      ["Resident Dashboard",start,end],["Tower",d.buildings.find(b=>b.id===tower)?.name??"All","Resident type",d.types.find(t=>t.id===type)?.name??"All"],
      ...stats.map(c=>[c.label,c.value,c.note]),["Completed moves (all time)",d.completed],...d.moveTypes,
      [],["Tower","Primary residents","Owners","Tenants","Other","Linked family members"],
      ...d.towers.map(t=>[t.name,total(t),t.owners,t.tenants,t.other,t.family]),["Total",count,owners,tenants,other,family],
      [],["Resident","Tower","Floor","Unit","Type","Status"],
      ...matches.map(r=>[r.name,r.tower,r.floor,r.unit,r.type,r.status]),
    ],end,"residents");
  }
  return <div className={s.container}>
    <div className={s.page} aria-busy={query.isFetching}>
      <header className={s.line}>
        <div><h1>{mm?"နေထိုင်သူ ဒက်ရှ်ဘုတ်":"Resident Dashboard"}</h1>
          <p>{mm?"နေထိုင်သူ၊ မိသားစုနှင့် အပြောင်းအရွှေ့မှတ်တမ်းများ":"Resident demographics, household records and move activity."}</p></div>
        <div className={s.actions}>
          <button onClick={()=>query.refetch()} disabled={!valid||query.isFetching}><IconRefresh/>{mm?"ပြန်ဖွင့်ရန်":"Refresh"}</button>
          <Link className={s.create} prefetch={false} href={directory+"/create"}><IconPlus/>{mm?"နေထိုင်သူ ထည့်ရန်":"Create Resident"}</Link>
        </div>
      </header>
      <section className={s.filters}>
        <div>
          <label>Reporting period<select value={preset} onChange={e=>choose(e.target.value)}>
            <option value="month">This Month</option><option value="last">Last Month</option>
            <option value="today">Today</option><option value="year">This Year</option><option value="custom">Custom</option>
          </select></label>
          {(["start","end"] as const).map(key=><label key={key}>{key==="start"?"Start date":"End date"}
            <input type="date" value={scope[key]} onChange={e=>{setPreset("custom");setScope({...scope,[key]:e.target.value});}}/></label>)}
          <select aria-label="Tower" value={tower} onChange={e=>setScope({...scope,tower:e.target.value})}>
            <option value="">All towers</option>{d.buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select aria-label="Resident type" value={type} onChange={e=>setScope({...scope,type:e.target.value})}>
            <option value="">All resident types</option>{d.types.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button type="button" data-export-button disabled={!valid||query.isPlaceholderData||query.isError} onClick={download}><IconDownload/>Export</button>
        </div>
        {!valid?<p role="alert">Choose a start date on or before the end date.</p>:query.isError?<p role="alert">Could not refresh resident records. Please retry.</p>:
          <small>Active records created by {appDayjs(end).format("DD MMM YYYY")} · Activity follows the selected period</small>}
      </section>
      {valid && !query.isError && <>
        <OverviewCards cards={stats.map(({note,...card})=>({...card,description:note}))} />
        <Charts towers={d.towers} mm={mm}/>
        <div className={s.details}>
          <section>
            <h2>{mm?"တာဝါအလိုက် အိမ်ထောင်စုများ":"Household records by tower"}</h2>
            <div className={s.scroll}><table className={s.households}>
              <thead><tr><th>Tower</th><th>Primary residents</th><th>Linked family members</th></tr></thead>
              <tbody>{d.towers.map(t=><tr key={t.name}><td>{t.name}</td><td>{total(t)}</td><td>{t.family}</td></tr>)}</tbody>
              <tfoot><tr><th>Total</th><td>{count}</td><td>{family}</td></tr></tfoot>
            </table></div>
            <small>Registered records, not actual occupancy.</small>
          </section>
          <section><h2>{mm?"အဝင် / အထွက် တောင်းဆိုချက်များ":"Move-in / Move-out requests"}</h2>
            <div className={s.moves}>
              <div><IconCircleCheck/><div><strong>{d.completed}</strong>Completed<small>(All time)</small></div></div>
              <div><IconSend/><div><strong>{d.moves}</strong>New<small>(Selected period)</small></div></div>
              <div>{d.moves?d.moveTypes.map(([label,n])=><span key={label}>{label} · <b>{n}</b></span>):<><IconFileDescription/><p>No move requests created in selected period.</p></>}
                <Link href={movePath} prefetch={false}>View move requests <IconArrowRight/></Link>
              </div>
            </div>
            {type&&<small>Type filter matches requests by resident name and unit. Unmatched or ambiguous requests are excluded.</small>}
          </section>
        </div>
        <section>
          <div className={s.line}>
            <h2>{mm?"နေထိုင်သူစာရင်း အကျဉ်း":"Resident directory (preview)"}</h2>
            <div className={s.actions}>
              <label className={s.search}><IconSearch/><input aria-label="Search residents" placeholder="Search resident name, unit or tower..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
              <Link href={directory} prefetch={false}>View resident directory <IconArrowRight/></Link>
            </div>
          </div>
          <div className={s.scroll}><table>
            <thead><tr>{["Resident","Tower","Floor","Unit","Type","Status"].map(label=><th key={label}>{label}</th>)}</tr></thead>
            <tbody>{matches.slice(0,4).map(r=><tr key={r.id}>
              <td><Link className={s.person} href={directory+"/"+encodeURIComponent(r.id)} prefetch={false}><span>{initials(r.name)}</span>{r.name}</Link></td>
              <td>{r.tower}</td><td>{r.floor}</td><td>{r.unit}</td><td>{r.type}</td><td><b className={s.status}>{r.status}</b></td>
            </tr>)}
            {!matches.length&&<tr><td colSpan={6}>No matching resident records.</td></tr>}</tbody>
          </table></div>
        </section>
      </>}
    </div>
  </div>;
}
