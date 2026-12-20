"use client";

import { useState } from "react";
import { Menu } from "@mantine/core";
import type { ExportFormat } from "@/lib/client/dashboard-export";
import { notifications } from "@mantine/notifications";
import { IconBuildingSkyscraper, IconCalendarEvent, IconDownload, IconStack2, IconUsers } from "@tabler/icons-react";
import s from "./overview-filters.module.css";

type Dates = { start: string; end: string };
type BaseScope = Dates & { tower: string };
export type OverviewScope = BaseScope & { floor: string };
type ResidentScope = BaseScope & { type: string };
type Option = { id: string; name: string };

function openCalendar(event: React.MouseEvent<HTMLInputElement>) {
  try {
    event.currentTarget.showPicker?.();
  } catch {
    // The native calendar icon may already have consumed the click.
  }
}

type Props = {
  mm: boolean;
  disabled: boolean;
  onExport: (format: ExportFormat) => Promise<void> | undefined;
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
  const { scope, mm, disabled: reportUnavailable, onExport } = props;
  // Keep the server's reporting period separate from the user's selection.
  const [defaults] = useState({ start: scope.start, end: scope.end });
  const [dates, setDates] = useState({ start: "", end: "" });
  const levels = new Map<number, string>();
  if (!props.resident) {
    for (const f of props.d.floors) {
      if (!scope.tower || f.buildingId === scope.tower) {
        levels.set(f.level, f.name || (mm ? "အထပ် " : "Floor ") + f.level);
      }
    }
  }

  function changeDates(next: Dates) {
    setDates(next);
    if (Boolean(next.start) !== Boolean(next.end)) return;
    const range = next.start ? next : defaults;
    if (props.resident) props.setScope({ ...props.scope, ...range });
    else props.setScope({ ...props.scope, ...range });
  }

  function changeTower(tower: string) {
    if (props.resident) props.setScope({ ...props.scope, tower });
    else props.setScope({ ...props.scope, tower, floor: "" });
  }

  async function exportReport(format: ExportFormat) {
    if (!reportUnavailable) {
      try {
        await onExport(format);
      } catch {
        notifications.show({ color: "red", message: "Export failed. Please try again." });
      }
      return;
    }
    notifications.show({
      color: "orange",
      message: scope.start > scope.end
        ? (mm ? "စတင်ရက်သည် ပြီးဆုံးရက်ထက် နောက်မကျရပါ။" : "From Date must be on or before To Date.")
        : (mm ? "အစီရင်ခံစာ ရယူပြီးမှ ထပ်မံကြိုးစားပါ။" : "Report unavailable. Try exporting again once the report has loaded."),
    });
  }

  return <div className={s.filters}>
    <div className={s.dates}>
      <IconCalendarEvent aria-hidden />
      <span className={s.dateField}>
        <input aria-label="From Date" title="From Date" type="date" value={dates.start}
          onClick={openCalendar}
          onChange={e => changeDates({ ...dates, start: e.target.value })} />
        {!dates.start && <span aria-hidden>From Date</span>}
      </span>
      <span aria-hidden>~</span>
      <span className={s.dateField}>
        <input aria-label="To Date" title="To Date" type="date" value={dates.end}
          onClick={openCalendar}
          onChange={e => changeDates({ ...dates, end: e.target.value })} />
        {!dates.end && <span aria-hidden>To Date</span>}
      </span>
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
    <Menu position="bottom-end" shadow="sm" withinPortal>
      <Menu.Target>
        <button type="button" data-export-button="outline">
          <IconDownload aria-hidden />{mm ? "ထုတ်ယူရန်" : "Export"}
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={() => exportReport("xlsx")}>Excel (.xlsx)</Menu.Item>
        <Menu.Item onClick={() => exportReport("csv")}>CSV (.csv)</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  </div>;
}
