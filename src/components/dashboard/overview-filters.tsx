import { IconBuildingSkyscraper, IconCalendarEvent, IconDownload, IconStack2 } from "@tabler/icons-react";
import s from "./property-dashboard.module.css";

export type OverviewScope = {start:string;end:string;tower:string;floor:string};
export function OverviewFilters({scope,setScope,d,mm,disabled,onExport}:{
  scope: OverviewScope; setScope: (value:OverviewScope)=>void; mm:boolean; disabled:boolean; onExport:()=>void;
  d:{buildings:{id:string;name:string}[];floors:{buildingId:string;level:number}[]};
}) {
  const {start,end,tower,floor}=scope;
  const levels = [...new Set(d.floors.filter(f => !tower || f.buildingId === tower).map(f => f.level))];
  return (
      <div className={s.filters}>
        <label title="Reporting period"><IconCalendarEvent/>
          <input aria-label="Start date" type="date" value={start} onChange={e=>setScope({...scope,start:e.target.value})}/>
          <span>–</span>
          <input aria-label="End date" type="date" value={end} onChange={e=>setScope({...scope,end:e.target.value})}/>
        </label>
        <label><IconBuildingSkyscraper/><select aria-label="Tower" value={tower} onChange={e=>setScope({...scope,tower:e.target.value,floor:""})}>
          <option value="">{mm?"တာဝါအားလုံး":"All towers"}</option>
          {d.buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
        <label><IconStack2/><select aria-label="Floor" value={floor} onChange={e=>setScope({...scope,floor:e.target.value})}>
          <option value="">{mm?"အထပ်အားလုံး":"All floors"}</option>
          {levels.map(l=><option key={l} value={l}>Floor {l}</option>)}
        </select></label>
        <button type="button" data-export-button disabled={disabled} onClick={onExport}><IconDownload/>{mm?"ထုတ်ယူရန်":"Export"}</button>
      </div>
  );
}
