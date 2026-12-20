"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconBuildingSkyscraper, IconCoins, IconTool, IconUsers,
  IconCalendarEvent, IconChevronRight, IconDownload, IconCar, IconBolt, IconSmartHome, IconRouter,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import type { ExecutiveData } from "@/lib/server/executive-overview";
import { ElectricityGauges } from "@/components/dashboard/electricity-gauges";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import s from "./executive.module.css";

const Building = dynamic(() => import("@/components/three/building-3d-card").then(m => m.Building3DCard), { ssr: false });
const Details = dynamic(() => import("./DashboardDetails"), { ssr: false });

function NearViewport({ children, id }: { children: ReactNode; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "350px" });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} id={id}>{visible && children}</div>;
}

type Dates = { start: string; end: string };
type Scope = Dates & { tower: string; floor: string };
const dateFormat = "YYYY-MM-DD";
const percent = (n: number, total: number) => total ? (100 * n / total).toFixed(1) + "%" : "—";
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

function exportCsv(rows: (string | number)[][], end: string) {
  const csv = rows.map(row => row.map(value => {
    const safe = typeof value === "string" && /^\s*[=+@-]/.test(value) ? "'" + value : String(value);
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  link.download = "dashboard-" + end + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function ExecutiveDashboard({ dates, initial }: { dates: Dates; initial?: ExecutiveData }) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const [preset, setPreset] = useState("month");
  const [scope, setScope] = useState<Scope>({ ...dates, tower: "", floor: "" });
  const { start, end, tower, floor } = scope;
  const valid = Boolean(start && end && start <= end);
  const query = useQuery({
    queryKey: ["executive-overview", scope],
    queryFn: ({ signal }) => api<ExecutiveData>("/api/dashboard/overview?" + new URLSearchParams(scope), { signal }),
    initialData: start === dates.start && end === dates.end && !tower && !floor ? initial : undefined,
    initialDataUpdatedAt: initial ? Date.parse(initial.generatedAt) : undefined,
    placeholderData: previous => previous,
    enabled: valid,
    staleTime: 20000,
    refetchInterval: 60000,
    retry: 1,
  });
  const data = query.data ?? initial;
  const levels = new Map(data?.floors.filter(f => !tower || f.buildingId === tower).map(f => [f.level, f.name]));
  function choose(value: string) {
    setPreset(value);
    if (value === "custom") return;
    const now = appDayjs();
    const last = now.subtract(1, "month");
    const first = value === "last" ? last.startOf("month") : value === "year" ? now.startOf("year") : value === "today" ? now : now.startOf("month");
    setScope({ ...scope, start: first.format(dateFormat), end: (value === "last" ? last.endOf("month") : now).format(dateFormat) });
  }
  return <div data-dashboard-overview className={s.root}>
    <div className={s.frame}>
    <div className={s.layout} aria-busy={query.isFetching}>
      <header className={s.title}>
        <div><h1>{mm ? "စီမံခန့်ခွဲမှု အကျဉ်းချုပ်" : "Executive Dashboard"}</h1>
          <p>{mm ? "အဆောက်အအုံ၊ လုပ်ငန်းအခြေအနေနှင့် စီမံခန့်ခွဲမှုဆိုင်ရာ အချက်အလက်များ" : "Property performance, operational status and management insights."}</p>
        </div>
        {data && <em>{mm ? "နောက်ဆုံးပြင်ဆင်ချိန်" : "Updated"} · {appDayjs(data.generatedAt).format("DD MMM YYYY, HH:mm")} MMT</em>}
      </header>
      <div className={s.filters}>
        <label>{mm ? "ကာလ" : "Reporting period"}<select value={preset} onChange={e => choose(e.target.value)}>
          <option value="month">This Month</option><option value="last">Last Month</option>
          <option value="today">Today</option><option value="year">This Year</option><option value="custom">Custom</option>
        </select></label>
        {(["start","end"] as const).map(k => <label key={k}>{k === "start" ? (mm ? "စတင်ရက်" : "Start Date") : (mm ? "ပြီးဆုံးရက်" : "End Date")}
          <input type="date" value={scope[k]} required onChange={e => { setPreset("custom"); setScope({ ...scope, [k]: e.target.value }); }} />
        </label>)}
        <label>{mm ? "တာဝါ" : "Tower"}<select value={tower} onChange={e => setScope({ ...scope, tower: e.target.value, floor: "" })}>
          <option value="">All towers</option>{data?.buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
        <label>{mm ? "အထပ်" : "Floor"}<select value={floor} onChange={e => setScope({ ...scope, floor: e.target.value })}>
          <option value="">All floors</option>{Array.from(levels, ([level,name]) => <option key={level} value={level}>{name || "Floor " + level}</option>)}
        </select></label>
        <button disabled={!valid || !data || query.isPlaceholderData || query.isError} onClick={() => data && download(data, scope)}><IconDownload size={16}/>{mm ? "ထုတ်ယူရန်" : "Export"}</button>
      </div>
      {!valid ? <p role="alert">Choose a valid date range. Start date must be on or before end date.</p> :
        query.isError ? <p role="alert">Could not refresh the overview. <button onClick={() => query.refetch()}>Retry</button></p> :
        data && <Report data={data} scope={scope} mm={mm} />}
    </div>
    <ElectricityGauges language={lang} initialScope="all" linkToRecords solidScope compact showHeader />
    <NearViewport><Building /></NearViewport>
    <NearViewport id="active-visitors"><Details /></NearViewport>
    </div>
  </div>;
}

type Tower = ExecutiveData["towers"][number];
function indicators(d: ExecutiveData): { label: string; value: (t: Tower) => number | string; highlight?: (t: Tower) => boolean }[] {
  const rates = d.towers.filter(t => t.billed).map(t => t.collected / t.billed);
  const counts = d.towers.map(t => t.requests);
  const rows: ReturnType<typeof indicators> = [
    { label: "Total units", value: t => t.total },
    { label: "Occupied", value: t => t.occupied },
    { label: "Occupancy", value: t => percent(t.occupied, t.total) },
    { label: "Billed (" + d.currency + ")", value: t => t.billed },
    { label: "Collected (" + d.currency + ")", value: t => t.collected },
    { label: "Collection rate", value: t => percent(t.collected, t.billed),
      highlight: t => !!t.billed && Math.min(...rates) < Math.max(...rates) && t.collected/t.billed === Math.min(...rates) },
  ];
  if (d.services) rows.push({ label: "Maintenance requests", value: t => t.requests,
    highlight: t => Math.min(...counts) < Math.max(...counts) && t.requests === Math.max(...counts) });
  if (d.visitors) rows.push({ label: "Resident invitations", value: t => t.invitations });
  return rows;
}

function download(d: ExecutiveData, scope: Scope) {
  exportCsv([
    ["Executive Dashboard", d.generatedAt, d.currency],
    ["Start", scope.start, "End", scope.end],
    ["Tower", d.buildings.find(b => b.id === scope.tower)?.name ?? "All", "Floor", scope.floor || "All"],
    ["Occupancy", percent(d.occupied,d.total)], ...Object.entries(d.statuses),
    ["Billed",d.billed], ["Collected",d.collected], ["Overdue balance",d.overdue],
    ...(d.services ? [["Open maintenance",d.open],["High or urgent",d.urgent],["Overdue preventive tasks (site)",d.preventive ?? 0]] : []),
    ...(d.visitors ? [
      ["Visitors inside",d.inside ?? 0],["Deliveries awaiting collection",d.waiting ?? 0],
      ["Visitor history",d.visitorHistory],["Active visitors",d.activeVisitors],
      ["Check-ins today",d.checkInsToday],["Requests today",d.requestsToday],
    ] : []),
    [], ["Indicator", ...d.towers.map(t => t.name)],
    ...indicators(d).map(row => [row.label, ...d.towers.map(row.value)]),
    [], ["Month","Billed","Collected"], ...d.trend.map(p => [p.month,p.billed,p.collected]),
    [], ["Site-wide","Count","Total"], ["Parking occupied",d.parking.occupied,d.parking.total],
    ["Active EV sessions",d.charging],["Devices online",d.devices.online,d.devices.total],
    ["Bookings today",d.bookings],["Paired hubs",d.hubs.paired,d.hubs.total],
  ],scope.end);
}

function Report({ data: d, scope, mm }: { data: ExecutiveData; scope: Scope; mm: boolean }) {
  const money = (value: number) => d.currency + " " + compact.format(value);
  const occupancy = percent(d.occupied,d.total);
  const stats = [
    { tone: "neutral", label: mm ? "နေထိုင်မှု" : "Occupancy", value: occupancy, note: d.occupied+" / "+d.total+" units", href: "/dashboard/units" },
    { tone: "rose", label: mm ? "ကောက်ခံရရှိငွေ" : "Invoice Collections", value: money(d.collected), note: d.billed ? percent(d.collected,d.billed)+" of billed" : "No invoices", href: "/dashboard/billing/payments" },
    { tone: d.overdue ? "error" : "neutral", label: mm ? "ရက်လွန်ငွေ" : "Overdue Balance", value: money(d.overdue), note: "All periods", href: "/dashboard/billing/invoice" },
    ...(d.services ? [{ tone: "warning", label: mm ? "ပြုပြင်ရန်ကျန်" : "Open Maintenance", value: d.open, note: d.urgent+" high / urgent", href: "/dashboard/maintenance" }] : []),
    ...(d.visitors ? [
      { tone: "info", label: mm ? "အတွင်းရှိ ဧည့်သည်များ" : "Visitors Inside", value: d.inside, note: "Checked in now", href: "/dashboard/visitors/history" },
      { tone: "neutral", label: mm ? "ဧည့်သည်မှတ်တမ်း" : "Visitor History", value: d.visitorHistory, note: "All time", href: "/dashboard/visitors/history" },
      { tone: "info", label: mm ? "လက်ရှိ ဧည့်သည်များ" : "Active Visitors", value: d.activeVisitors, note: "Passes & VIP", href: "#active-visitors" },
      { tone: "rose", label: mm ? "ယနေ့ဝင်ရောက်သူ" : "Check-ins Today", value: d.checkInsToday, note: "Today · MMT", href: "/dashboard/visitors/history" },
      { tone: "neutral", label: mm ? "ယနေ့ တောင်းဆိုချက်များ" : "Requests Today", value: d.requestsToday, note: "Approvals", href: "/dashboard/visitors/approval" },
    ] : []),
  ];
  const ranked = d.towers.filter(t => t.billed > 0).sort((a,b) => a.collected/a.billed - b.collected/b.billed);
  const low = ranked[0], high = ranked[ranked.length-1];
  const gap = ranked.length > 1 ? 100 * (high.collected/high.billed - low.collected/low.billed) : 0;
  const insights = [
    { icon: IconCoins, label: "Finance", text: gap >= 0.05 ? low.name+" trails "+high.name+" by "+gap.toFixed(1)+" percentage points in collections." :
      d.billed || d.collected ? money(d.collected)+" received and "+money(d.billed)+" billed this period." : "No invoices or payments recorded for this period.", path: "reports/payment" },
    { icon: IconBuildingSkyscraper, label: "Property", text: d.total ? (d.statuses.Available ?? 0)+" units available out of "+d.total+". Current occupancy is "+occupancy+"." : "No units match these filters.", path: "units" },
    ...(d.services ? [{ icon: IconTool, label: "Maintenance", text: d.topic ? d.topic[0]+" is the most reported category with "+d.topic[1]+" requests." : "No maintenance requests for this period.", path: "reports/maintenance" }] : []),
    ...(d.visitors ? [{ icon: IconUsers, label: "Visitor Activity", text: d.busiest ? (d.busiest.unit ? "Unit "+d.busiest.unit : "The busiest host")+" has the most resident invitations ("+d.busiest.count+")." : "No resident invitations for this period.", path: "reports/visitor" }] : []),
    ...(d.services ? [{ icon: IconCalendarEvent, label: "Preventive maintenance", text: d.preventive ? "Overdue scheduled tasks across the site: "+d.preventive+"." : "No overdue scheduled tasks across the site.", path: "maintenance/preventive" }] : []),
  ];
  const offline = d.devices.total - d.devices.online, unpaired = d.hubs.total - d.hubs.paired;
  const operations = [
    { icon: IconCar, label: "Parking", value: d.parking.occupied+" / "+d.parking.total, note: "Occupied · "+d.parking.available+" available", path: "parking/slots" },
    { icon: IconBolt, label: "EV charging", value: d.charging, note: "Active charging sessions", path: "billing/ev-charging" },
    { icon: IconSmartHome, label: "Smart home devices", value: d.devices.online+" / "+d.devices.total, note: "Online · "+offline+" offline", path: "aquara", warn: offline },
    { icon: IconCalendarEvent, label: "Facilities bookings", value: d.bookings+" today", note: "Scheduled for today", path: "amenities" },
    { icon: IconRouter, label: "Smart home hubs", value: d.hubs.paired+" / "+d.hubs.total, note: "Paired · "+unpaired+" unpaired", path: "aquara", warn: unpaired },
  ];
  function heading(title: string, path?: string) {
    return <div className={s.heading}><h2>{title}</h2>{path && <Link prefetch={false} href={"/dashboard/"+path} aria-label={"View details · "+title}>{mm ? "အသေးစိတ်" : "View details"}<IconChevronRight size={14}/></Link>}</div>;
  }
  return <>
    <section>{heading(mm ? "အကျဉ်းချုပ်" : "Top Summary")}
      <div className={s.stats}><StatisticCards cards={stats} /></div>
    </section>
    <div className={s.pair}>
      <section className={s.panel}>{heading(mm ? "တာဝါအလိုက် အခြေအနေ" : "Property Performance by Tower","reports/occupancy")}
        <div className={s.scroll}><table><thead><tr><th>Indicator</th>{d.towers.map(t => <th key={t.id}><IconBuildingSkyscraper size={27} stroke={1.2}/>{t.name}</th>)}</tr></thead>
        <tbody>{indicators(d).map(row => <tr key={row.label}><th scope="row">{row.label}</th>{d.towers.map(t => {
          const v = row.value(t);
          return <td key={t.id} className={row.highlight?.(t) ? s.highlight : undefined}>{typeof v === "number" ? number(v) : v}</td>;
        })}</tr>)}</tbody></table></div>
        <em>Occupancy is current. Billing, requests and invitations follow the reporting period.</em>
      </section>
      <section className={s.panel}>{heading(mm ? "စီမံခန့်ခွဲမှု အချက်အလက်များ" : "Management Insights","reports/maintenance")}
        <div className={s.insights}>{insights.map(({ icon: Icon, label, text, path }) => <Link prefetch={false} key={path} href={"/dashboard/"+path}>
          <span><Icon size={22} stroke={1.55}/></span><div><b>{label}</b> · {text}</div></Link>)}</div>
      </section>
    </div>
    <div className={s.charts}>
      <section className={s.panel}>{heading(mm ? "ဘေလ်နှင့် ကောက်ခံရရှိငွေ" : "Billing & Collection Trend","reports/payment")}
        <Trend data={d} end={scope.end}/></section>
      <section className={s.panel}>{heading(mm ? "နေထိုင်မှု အခြေအနေ" : "Occupancy Breakdown","reports/occupancy")}
        <Occupancy data={d}/></section>
    </div>
    <section className={s.panel}><div className={s.liveTitle}>{heading(mm ? "လက်ရှိ လုပ်ငန်းအခြေအနေ" : "Live Operational Status")}<em>Site-wide · Updated every minute</em></div>
      <div className={s.ops}>{operations.map(({ icon: Icon, label, value, note, path, warn }) => <Link prefetch={false} key={label} href={"/dashboard/"+path} data-warn={!!warn}>
        <div><Icon size={20} stroke={1.6}/><b>{label}</b><span>Live</span></div><strong>{value}</strong><small>{note}</small></Link>)}</div>
    </section>
  </>;
}

function Trend({ data: d, end }: { data: ExecutiveData; end: string }) {
  const max = Math.max(1,...d.trend.flatMap(p => [p.billed,p.collected]));
  const scale = max >= 1e6 ? 1e6 : max >= 1000 ? 1000 : 1;
  const unit = d.currency + (scale === 1e6 ? " M" : scale === 1000 ? " K" : "");
  const step = Math.pow(10, Math.floor(Math.log10(max/4)));
  const limit = Math.ceil(max/4/step)*step*4;
  const format = (v: number) => Number((v/scale).toFixed(2));
  return <div className={s.trend} aria-label={"Six months through "+end}>
    <div className={s.plot}>
      {[0,1,2,3,4].map(i => <div key={i} className={s.gridline} style={{bottom:i*25+"%"}}><span>{format(limit*i/4)}</span></div>)}
      {d.trend.map(p => <div className={s.month} key={p.month}>
        {(["billed","collected"] as const).map(k => <div key={k} title={p.month+" "+k+" · "+d.currency+" "+number(p[k])} style={{height:100*p[k]/limit+"%"}}>
          <span>{format(p[k])}</span></div>)}
        <b>{appDayjs(p.month+"-01").format("MMM")}</b>
      </div>)}
    </div>
    <div className={s.legend}><span>Billed ({unit})</span><span>Collected ({unit})</span></div>
  </div>;
}

function Occupancy({ data: d }: { data: ExecutiveData }) {
  const colors = ["#b0163f","#dedede","#d69c38","#7498b8","#9268a1"];
  const names = ["Occupied","Available",...Object.keys(d.statuses).filter(k => !["Occupied","Available"].includes(k))];
  let offset = 0;
  const slices = names.map((name,i) => {
    const value = d.statuses[name] ?? 0;
    const start = offset;
    offset += d.total ? 100*value/d.total : 0;
    const color = colors[i%colors.length];
    return { name, value, color, stop: color+" "+start+"% "+offset+"%" };
  });
  return <div className={s.breakdown}>
    <div className={s.ring} style={{background: d.total ? "conic-gradient("+slices.map(r => r.stop).join(",")+")" : colors[1]}}>
      <div><strong>{percent(d.occupied,d.total)}</strong>Occupancy</div>
    </div>
    <div>{slices.map(r => <div className={s.key} key={r.name}>
      <i style={{background:r.color}}/><b>{r.name}</b><span>{r.value} units ({percent(r.value,d.total)})</span>
    </div>)}</div>
  </div>;
}
