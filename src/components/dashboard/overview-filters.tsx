"use client";

import { IconBuildingSkyscraper, IconCalendarEvent, IconDownload, IconStack2, IconUsers } from "@tabler/icons-react";
import s from "./overview-filters.module.css";

type Dates = { start: string; end: string };
type BaseScope = Dates & { tower: string };
export type OverviewScope = BaseScope & { floor: string };
type ResidentScope = BaseScope & { type: string };
type Option = { id: string; name: string };

type Props = {
  mm: boolean;
  disabled: boolean;
  onExport: () => void;
} & ({
  resident?: false;
  scope: OverviewScope;
  setScope: (value: OverviewScope) => void;
  d: { buildings: Option[]; floors: { buildingId: string; level: number; name?: string | null }[] };
} | {
  resident: true;
  scope: ResidentScope;
  setScope: (value: ResidentScope) => void;
  d: { buildings: Option[]; types: Option[] };
});

export function OverviewFilters(props: Props) {
  const { scope, mm, disabled, onExport } = props;
  const levels = new Map<number, string>();
  if (!props.resident) {
    for (const f of props.d.floors) {
      if (!scope.tower || f.buildingId === scope.tower) {
        levels.set(f.level, f.name || (mm ? "အထပ် " : "Floor ") + f.level);
      }
    }
  }

  function changeDates(dates: Partial<Dates>) {
    if (props.resident) props.setScope({ ...props.scope, ...dates });
    else props.setScope({ ...props.scope, ...dates });
  }

  function changeTower(tower: string) {
    if (props.resident) props.setScope({ ...props.scope, tower });
    else props.setScope({ ...props.scope, tower, floor: "" });
  }

  return <div className={s.filters}>
    <div className={s.dates}>
      <IconCalendarEvent aria-hidden />
      <input aria-label="Start date" type="date" value={scope.start}
        onChange={e => changeDates({ start: e.target.value })} />
      <span>–</span>
      <input aria-label="End date" type="date" value={scope.end}
        onChange={e => changeDates({ end: e.target.value })} />
    </div>
    <label className={s.field}><IconBuildingSkyscraper aria-hidden />
      <select aria-label="Tower" value={scope.tower} onChange={e => changeTower(e.target.value)}>
        <option value="">{mm ? "တာဝါအားလုံး" : "All towers"}</option>
        {props.d.buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
    </label>
    {props.resident ? <label className={s.field}><IconUsers aria-hidden />
      <select aria-label="Resident type" value={props.scope.type} onChange={e => props.setScope({ ...props.scope, type: e.target.value })}>
        <option value="">{mm ? "နေထိုင်သူအမျိုးအစားအားလုံး" : "All resident types"}</option>
        {props.d.types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
    </label> : <label className={s.field}><IconStack2 aria-hidden />
      <select aria-label="Floor" value={props.scope.floor} onChange={e => props.setScope({ ...props.scope, floor: e.target.value })}>
        <option value="">{mm ? "အထပ်အားလုံး" : "All floors"}</option>
        {Array.from(levels, ([level, name]) => <option key={level} value={level}>{name}</option>)}
      </select>
    </label>}
    <button type="button" data-export-button disabled={disabled} onClick={onExport}>
      <IconDownload aria-hidden />{mm ? "ထုတ်ယူရန်" : "Export"}
    </button>
  </div>;
}
