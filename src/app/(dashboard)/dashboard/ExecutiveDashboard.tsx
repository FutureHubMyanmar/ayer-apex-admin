"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { OverviewFilters } from "@/components/dashboard/overview-filters";
import Details from "./DashboardDetails";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IconClock, IconAlertCircle, IconIdBadge2, IconBuilding, IconCreditCard, IconTool, IconUsers,
  IconCalendarEvent, IconChevronRight, IconCar, IconBolt, IconSmartHome, IconRouter,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { exportDashboard, heading, header, type ExportFormat } from "@/lib/client/dashboard-export";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import type { ExecutiveData } from "@/lib/server/executive-overview";
import { ExecutiveElectricity } from "@/components/dashboard/electricity-gauges";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import s from "./executive.module.css";

const Building = dynamic(() => import("@/components/three/building-3d-card").then(m => m.Building3DCard), { ssr: false });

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

const percent = (n: number, total: number) => total ? (100 * n / total).toFixed(1) + "%" : "—";
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export default function ExecutiveDashboard({ dates, initial }: { dates: Dates; initial?: ExecutiveData }) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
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
  return <div data-dashboard-overview className={s.root}>
    <div className={s.frame}>
    <div className={s.layout} aria-busy={query.isFetching}>
      <header className={s.title}>
        <nav className={s.crumb} aria-label="Breadcrumb">
          <Link href="/dashboard">{mm ? "ဒက်ရှ်ဘုတ်" : "Dashboard"}</Link>
          <span aria-hidden>/</span>{mm ? "အကျဉ်းချုပ်" : "Overview"}
        </nav>
        <h1>{mm ? "စီမံခန့်ခွဲမှု အကျဉ်းချုပ်" : "Executive Dashboard"}</h1>
          <p>{mm ? "အဆောက်အအုံ၊ လုပ်ငန်းအခြေအနေနှင့် စီမံခန့်ခွဲမှုဆိုင်ရာ အချက်အလက်များ" : "Property performance, operational status and management insights."}</p>
      </header>
      <OverviewFilters executive scope={scope} setScope={setScope} mm={mm}
        d={data ?? { buildings: [], floors: [] }}
        disabled={!valid || !data || query.isPlaceholderData || query.isError}
        onExport={format => data && download(data, scope, format)} />
      {!valid ? <p role="alert">Choose a valid date range. Start date must be on or before end date.</p> :
        query.isError ? <p role="alert">Could not refresh the overview. <button onClick={() => query.refetch()}>Retry</button></p> :
        data && <Report data={data} scope={scope} mm={mm} language={lang} />}
    </div>
    {(!valid || query.isError || !data) && <ExecutiveElectricity language={lang} className={s.panel} headerClassName={s.heading} />}
    <NearViewport><Building key={tower} initialBuilding={tower} /></NearViewport>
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

function download(d: ExecutiveData, scope: Scope, format: ExportFormat) {
  return exportDashboard(format, [
    heading("Executive Dashboard", { "Generated at": d.generatedAt, Currency: d.currency }),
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
    [], header("Tower indicators", "Indicator", ...d.towers.map(t => t.name)),
    ...indicators(d).map(row => [row.label, ...d.towers.map(row.value)]),
    [], header("Monthly billing", "Month","Billed","Collected"), ...d.trend.map(p => [p.month,p.billed,p.collected]),
    [], header("Site totals", "Site-wide","Count","Total"), ["Parking occupied",d.parking.occupied,d.parking.total],
    ["Active EV sessions",d.charging],["Devices online",d.devices.online,d.devices.total],
    ["Bookings today",d.bookings],["Paired hubs",d.hubs.paired,d.hubs.total],
  ],scope.end);
}

function Report({ data: d, scope, mm, language }: { data: ExecutiveData; scope: Scope; mm: boolean; language: string }) {
  const money = (value: number) => d.currency + " " + compact.format(value);
  const occupancy = percent(d.occupied,d.total);
  const stats = [
    { icon: IconBuilding, iconColor: "primary", label: mm ? "နေထိုင်မှု" : "Occupancy", value: occupancy, note: mm ? `${d.total} ခန်းမှ ${d.occupied} ခန်း` : `${d.occupied} of ${d.total} units`, href: "/dashboard/units" },
    { icon: IconCreditCard, iconColor: "green", label: mm ? "ကောက်ခံရရှိငွေ" : "Payment receipts", value: money(d.collected), note: mm ? "ရွေးထားသည့်ကာလ" : "This period", href: "/dashboard/billing/payments" },
    { icon: IconAlertCircle, iconColor: "red", label: mm ? "ရက်လွန်ငွေ" : "Overdue balance", value: money(d.overdue), note: mm ? "ကာလအားလုံး" : "All periods", href: "/dashboard/billing/invoice" },
    ...(d.services ? [{ icon: IconTool, iconColor: "amber", label: mm ? "ပြုပြင်ရန်ကျန်" : "Open maintenance", value: d.open, note: mm ? `အရေးကြီး ${d.urgent} ခု` : `${d.urgent} high or urgent`, href: "/dashboard/maintenance" }] : []),
    ...(d.visitors ? [
      { icon: IconClock, iconColor: "slate", label: mm ? "ဧည့်သည်မှတ်တမ်း" : "Visitor history", value: d.visitorHistory, note: mm ? "အချိန်အားလုံး" : "All time", href: "/dashboard/visitors/history" },
      { icon: IconIdBadge2, iconColor: "teal", label: mm ? "လက်ရှိ ဧည့်သည်များ" : "Active visitors", value: d.activeVisitors, note: mm ? "ခွင့်ပြုကတ်နှင့် VIP" : "Passes & VIP", href: "#active-visitors" },
    ] : []),
  ];
  const ranked = d.towers.filter(t => t.billed > 0).sort((a,b) => a.collected/a.billed - b.collected/b.billed);
  const low = ranked[0], high = ranked[ranked.length-1];
  const gap = ranked.length > 1 ? 100 * (high.collected/high.billed - low.collected/low.billed) : 0;
  const insights = [
    { icon: IconCreditCard, label: "Finance", text: gap >= 0.05 ? low.name+" trails "+high.name+" by "+gap.toFixed(1)+" percentage points in collections." :
      d.billed || d.collected ? money(d.collected)+" received and "+money(d.billed)+" billed this period." : "No bills or payments recorded for this period.", path: "reports/payment" },
    { icon: IconBuilding, label: "Property", text: d.total ? (d.statuses.Available ?? 0)+" units available out of "+d.total+". Current occupancy is "+occupancy+"." : "No units match these filters.", path: "units" },
    ...(d.services ? [{ icon: IconTool, label: "Maintenance", text: d.topic ? d.topic[0]+" is the most reported category with "+d.topic[1]+" requests." : "No maintenance requests for this period.", path: "reports/maintenance" }] : []),
    ...(d.visitors ? [{ icon: IconUsers, label: "Visitor activity", text: d.busiest ? (d.busiest.unit ? "Unit "+d.busiest.unit : "The busiest host")+" has the most resident invitations ("+d.busiest.count+")." : "No resident invitations for this period.", path: "reports/visitor" }] : []),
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
  return <>
    <section className={s.summarySection} aria-label={mm ? "အကျဉ်းချုပ်" : "Top Summary"}>
      {stats.map(({ icon: Icon, label, value, href, note, iconColor }) => (
        <Link key={href} href={href} prefetch={false} className={s.tile} data-overview-card>
          <span className={s.tileLabel}>
            <span className={s.tileIcon} data-color={iconColor}><Icon size={21} stroke={1.9} aria-hidden /></span>
            {label}
            <IconChevronRight className={s.arrow} size={15} aria-hidden />
          </span>
          <strong data-statistic-value>{value}</strong>
          <small>{note}</small>
        </Link>
      ))}
    </section>
    <ExecutiveElectricity language={language} className={s.panel} headerClassName={s.heading} />
    <div className={s.pair}>
      <DashboardCard className={s.panel} headerClassName={s.heading} title={mm ? "တာဝါအလိုက် အခြေအနေ" : "Property performance by tower"} href="/dashboard/reports/occupancy" linkLabel={mm ? "အိမ်ခြံမြေ" : "Property"}>
        <div className={s.scroll}><table><thead><tr><th>Indicator</th>{d.towers.map(t => <th key={t.id}>{t.name}</th>)}</tr></thead>
        <tbody>{indicators(d).map(row => <tr key={row.label}><th scope="row">{row.label}</th>{d.towers.map(t => {
          const v = row.value(t);
          return <td key={t.id} className={row.highlight?.(t) ? s.highlight : undefined}>{typeof v === "number" ? number(v) : v}</td>;
        })}</tr>)}</tbody></table></div>
        <em>Occupancy is current. Billing, requests and invitations follow the reporting period.</em>
      </DashboardCard>
      <DashboardCard className={s.panel} headerClassName={s.heading} title={mm ? "စီမံခန့်ခွဲမှု အချက်အလက်များ" : "Management insights"} href="/dashboard/reports/maintenance" linkLabel={mm ? "အသေးစိတ်" : "View details"}>
        <div className={s.insights}>{insights.map(({ icon: Icon, label, text, path }) => <Link prefetch={false} key={path} href={"/dashboard/"+path}>
          <span className={s.insightIcon}><Icon size={19} stroke={1.7} aria-hidden="true" /></span>
          <span className={s.insightCopy}><b>{label}</b><span>{text}</span></span>
          <IconChevronRight className={s.insightChevron} size={17} aria-hidden="true" />
        </Link>)}</div>
      </DashboardCard>
    </div>
    <div className={s.charts}>
      <DashboardCard className={s.panel} headerClassName={s.heading} title={mm ? "ဘေလ်နှင့် ကောက်ခံရရှိငွေ" : "Monthly billing & collection"} href="/dashboard/reports/payment" linkLabel={mm ? "အသေးစိတ်" : "View details"}>
        <Trend data={d} end={scope.end}/></DashboardCard>
      <DashboardCard className={s.panel} headerClassName={s.heading} title={mm ? "နေထိုင်မှု အခြေအနေ" : "Occupancy breakdown"} href="/dashboard/reports/occupancy" linkLabel={mm ? "အသေးစိတ်" : "View details"}>
        <Occupancy data={d}/></DashboardCard>
    </div>
    <section><div className={s.liveTitle}><h2>{mm ? "လက်ရှိ လုပ်ငန်းအခြေအနေ" : "Live operational status"}</h2><em>Site-wide · Updated every minute</em></div>
      <div className={s.ops} data-operation-cards>{operations.map(({ icon: Icon, label, value, note, path, warn }) => <Link prefetch={false} key={label} href={"/dashboard/"+path} data-warn={!!warn}>
        <div className={s.opsLabel}><span className={s.opsIcon}><Icon size={18} stroke={1.6}/></span><b>{label}</b></div>
        <div className={s.opsValue}><strong>{value}</strong><small>{note}</small></div>
      </Link>)}</div>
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
  const colors = ["#b7293c","#e6e4e9","#d69c38","#7498b8","#9268a1"];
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
    <div className={s.ring} data-occupancy-ring style={{background: d.total ? "conic-gradient("+slices.map(r => r.stop).join(",")+")" : colors[1]}}>
      <div><strong>{percent(d.occupied,d.total)}</strong>Occupied</div>
    </div>
    <div>{slices.map(r => <div className={s.key} key={r.name}>
      <i style={{background:r.color}}/><b>{r.name}</b><span>{r.value} · {percent(r.value,d.total)}</span>
    </div>)}</div>
  </div>;
}
