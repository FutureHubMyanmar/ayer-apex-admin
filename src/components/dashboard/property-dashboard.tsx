"use client";

import { OverviewFilters } from "./overview-filters";
import { OverviewCards } from "./overview-cards";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { IconArmchair, IconBuildingSkyscraper, IconCirclePercentage, IconStack2, IconUsers } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { exportCsv } from "@/lib/client/dashboard-csv";
import { appDayjs } from "@/lib/date-time";
import { menuDashboards, type DashboardSource } from "@/lib/menu-dashboards";
import type { PropertyOverviewData as Data } from "@/lib/server/property-overview";
import s from "./property-dashboard.module.css";

const Directory = dynamic(() => import("./menu-dashboard").then(m => m.MenuDashboardView));
type Dates = { start: string; end: string };
type Scope = Dates & {tower: string; floor: string};
const rate = (count: number, total: number) => total ? (count*100/total).toFixed(1)+"%" : "—";

function download(d: Data, scope: Scope) {
  const r = d.residential;
  exportCsv([
    [d.name, "Property Dashboard"], ["Request period",scope.start,scope.end],
    ["Tower",d.buildings.find(b => b.id === scope.tower)?.name ?? "All","Floor",scope.floor || "All"],
    ["Facilities (site-wide)",d.facilities], [],
    ["Current occupancy","Units","Occupied","Vacant","Other","Occupancy"],
    ...[...d.towers,{...d,name:"Total"}].map(t => [t.name,t.total,t.occupied,t.vacant,t.total-t.occupied-t.vacant,rate(t.occupied,t.total)]),
    ...(r ? [[],["Residential service requests",...d.towers.map(t => t.name)],
      ...r.bands.map(b => [b.label,...b.counts]),
      ["Total",...d.towers.map((_,i) => r.bands.reduce((n,b) => n+b.counts[i],0))],
      ["Commercial excluded",r.commercial],["Unassigned excluded",r.unassigned],
      [],["Tower","Floor","Issue","Reports","Units","Open"],
      ...r.top.map(t => [t.tower,t.level,t.category,t.reports,t.units,t.open])] : []),
  ],scope.end,"property");
}

function TowerDrawing({ occupied, total }: { occupied: number; total: number }) {
  const height = total ? 126*occupied/total : 0;
  return <svg className={s.drawing} viewBox="0 0 136 178" aria-hidden="true" stroke="currentColor" strokeWidth=".85" strokeLinejoin="round" fill="none">
    <path fill="#d5c1bc" stroke="none" d="M2 174Q7 168 30 169H108Q132 168 134 174Z"/>
    {[5,111].map(x => <g key={x} transform={"translate("+x+" 0)"}>
      <path fill="#efc7cb" d="M9 166C-1 169 -2 159 3 157C1 151 8 146 11 151C18 149 20 156 17 158C24 164 15 169 9 166Z"/>
      <path d="M10 174V155M6 159L10 163L15 158"/>
    </g>)}
    <path fill="#f7f4f2" d="M35 28V13L68 3L101 13V28M42 20V15L62 9V19M74 19V9L94 15V20"/>
    <path fill="#fff" d="M29 173V24L65 16V153H71V16L107 24V173Z"/>
    <path d="M68 3V153M30 29L65 22M107 29L71 22"/>
    {[30,72].map(x => <g key={x}>
      <rect x={x} y="30" width="34" height="126" fill="#efe7e5" stroke="none"/>
      <rect x={x} y={156-height} width="34" height={height} fill="#c14362" stroke="none"/>
      {Array.from({length:19},(_,i) => <path key={i} d={"M"+x+" "+(30+i*7)+"h34"} opacity=".73"/>)}
      <path d={"M"+(x+17)+" 30v126"} opacity=".55"/>
    </g>)}
    <path d="M29 156H107V161H29ZM34 161V173M49 161V173M87 161V173M102 161V173M61 173V161H75V173M68 161V173M20 173H116"/>
  </svg>;
}

export function PropertyDashboard({ initial, dates, sources }: { initial: Data; dates: Dates; sources: DashboardSource[] }) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const [scope,setScope] = useState<Scope>({...dates,tower:"",floor:""});
  const [expanded,setExpanded] = useState(false);
  const {start,end,tower,floor}=scope;
  const valid = !!start && !!end && start <= end;
  const query = useQuery({
    queryKey: ["property-overview",scope],
    queryFn: ({signal}) => api<Data>("/api/dashboard/property?"+new URLSearchParams(scope),{signal}),
    enabled:valid, staleTime:30000, refetchInterval:60000, retry:1,
    initialData: !tower && !floor && start === dates.start && end === dates.end ? initial : undefined,
    placeholderData: prev => prev,
  });
  const d = query.data ?? initial;
  const occupancy = rate(d.occupied,d.total);
  const other = d.total-d.occupied-d.vacant;
  const stats = [
    {icon:IconBuildingSkyscraper,label:mm?"စုစုပေါင်းအခန်း":"Total units",value:d.total,path:"units"},
    {icon:IconUsers,label:mm?"နေထိုင်ဆဲ":"Occupied",value:d.occupied,path:"units?status=Occupied"},
    {icon:IconArmchair,label:mm?"အခန်းလွတ်":"Vacant",value:d.vacant,path:"units?status=Available"},
    {icon:IconCirclePercentage,label:mm?"နေထိုင်မှုနှုန်း":"Occupancy",value:occupancy,path:"reports/occupancy"},
    {icon:IconStack2,label:mm?"အဆောက်အဦဝန်ဆောင်မှုများ":"Facilities",value:d.facilities,path:"facilities"},
  ];
  const r = d.residential;
  const peak = Math.max(1,...(r?.bands.flatMap(b => b.counts) ?? []));
  const leading = r?.top[0];
  return <div className={s.container}>
    <div className={`${s.page} ${s.property}`} aria-busy={query.isFetching}>
      <header>
        <h1>{mm?"အိမ်ခြံမြေ ဒက်ရှ်ဘုတ်":"Property Dashboard"}</h1>
        <p>{mm?"တာဝါအလိုက် နေထိုင်မှုနှုန်း၊ အခန်းလွတ်များနှင့် ပြုပြင်ရန် တောင်းဆိုမှုများကို ကြည့်ရှုပါ။":"Compare occupancy, vacant units and service requests across towers."}</p>
      </header>
      <OverviewFilters scope={scope} setScope={setScope} d={d} mm={mm} disabled={!valid || query.isError || query.isPlaceholderData} onExport={()=>download(d,scope)}/>
      {!valid && <p role="alert">Select a start date on or before the end date.</p>}
      {query.isError && <p role="alert">Could not refresh property data. <button onClick={()=>query.refetch()}>Retry</button></p>}
      <OverviewCards cards={stats.map(({path,...card})=>({...card,href:"/dashboard/"+path}))} />
      <div className={s.upper}>
        <section><h2>{mm?"တာဝါအလိုက် နေထိုင်မှု":"Occupancy by tower"}</h2>
          <div className={s.towers}>{d.towers.map(t=><article key={t.id}>
            <TowerDrawing {...t}/>
            <div><b>{t.name}</b><p><strong>{t.total}</strong> units</p>
              <p><strong>{t.occupied}</strong> occupied</p><p><strong>{t.vacant}</strong> vacant</p>
              {t.total>t.vacant+t.occupied && <p>{t.total-t.occupied-t.vacant} other</p>}
              <strong>{rate(t.occupied,t.total)}</strong>
            </div>
          </article>)}</div>
        </section>
        <section><h2>{mm?"နေထိုင်မှု အခြေအနေ":"Occupancy breakdown"}</h2>
          <div className={s.breakdown}>
            <div className={s.ring} style={{background:d.total ? "conic-gradient(var(--red) "+occupancy+", #dedede "+occupancy+" "+rate(d.occupied+d.vacant,d.total)+", #d6a154 0)" : "#dedede"}}>
              <strong>{occupancy}</strong>
            </div>
            <div><p><i/>{d.occupied} occupied</p><p><i/>{d.vacant} vacant</p>{other>0 && <p><i/>{other} other</p>}</div>
          </div>
        </section>
      </div>
      {r && <div className={s.lower}>
        <section><h2>{mm?"လူနေခန်း ပြုပြင်ရန် တောင်းဆိုမှုများ":"Residential service requests"}</h2>
          <div className={s.scroll}><table>
            <thead><tr><th>Floors</th>{d.towers.map(t=><th key={t.id}>{t.name}</th>)}</tr></thead>
            <tbody>{r.bands.map(b=><tr key={b.label}><th scope="row">{b.label}</th>{b.counts.map((n,i)=>
              <td key={d.towers[i].id} style={n ? {background:"rgb(217 32 76 / "+(0.04+0.34*n/peak)+")"} : undefined}>{n}</td>)}</tr>)}</tbody>
            <tfoot><tr><th>Total</th>{d.towers.map((t,i)=><td key={t.id}>{r.bands.reduce((sum,b)=>sum+b.counts[i],0)}</td>)}</tr></tfoot>
          </table></div>
          <small>{r.commercial} commercial requests on floors 1–3 excluded.{r.unassigned>0 && " "+r.unassigned+" without a residential location excluded."}</small>
        </section>
        <section><h2>{mm?"ပြဿနာ အများဆုံးနေရာများ":"Top issue locations"}</h2>
          <div className={s.scroll}><table className={s.issues}>
            <thead><tr>{["Location","Issue","Reports","Units","Open"].map(text=><th key={text}>{text}</th>)}</tr></thead>
            <tbody>{r.top.map(t=><tr key={JSON.stringify([t.tower,t.level,t.category])}>
              <th scope="row">{t.tower} / F{t.level}</th><td>{t.category}</td><td>{t.reports}</td><td>{t.units}</td><td>{t.open}</td>
            </tr>)}</tbody>
          </table></div>
          {leading ? <p className={s.callout}>{leading.tower} · Floor {leading.level} · {leading.category} · {leading.reports} {leading.reports===1?"report":"reports"} from {leading.units} {leading.units===1?"unit":"units"}.</p> :
            <p className={s.empty}>{mm?"ဤကာလအတွင်း ပြုပြင်ရန် တောင်းဆိုမှု မရှိပါ။":"No residential service requests for this period."}</p>}
        </section>
      </div>}
      <small>Occupancy is current. Facilities are site-wide. Dates apply to service requests in Myanmar time.</small>
      <nav>
        <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?"Hide":"Show"} unit directory &amp; reports</button>
        <Link href="/dashboard/buildings/create">Create Building</Link>
        <Link href="/dashboard/3d-view">3D property view</Link>
        <Link href="/dashboard/3d-view/tours">360° tours</Link>
      </nav>
    </div>
    {expanded && <Directory menu="property" config={menuDashboards.property} sources={sources}/>}
  </div>;
}
