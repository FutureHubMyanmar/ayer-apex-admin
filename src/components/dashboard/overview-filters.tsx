"use client";

import { useState } from "react";
import { Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import "dayjs/locale/my";
import { appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import type { ExportFormat } from "@/lib/client/dashboard-export";
import { notifications } from "@mantine/notifications";
import { IconBuildingSkyscraper, IconCalendarEvent, IconStack2, IconUsers } from "@tabler/icons-react";
import { DashboardExportMenu } from "./dashboard-export-menu";
import { extendedReportingPeriods } from "./extended-reporting-periods";
import s from "./overview-filters.module.css";

type Dates = { start: string; end: string };
type BaseScope = Dates & { tower: string };
export type OverviewScope = BaseScope & { floor: string };
type ResidentScope = BaseScope & { type: string };
type Option = { id: string; name: string };

type Props = {
  mm: boolean;
  executive?: boolean;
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

function reportingPeriods(today: string, mm: boolean) {
  const month = appDayjs(today).startOf("month");
  const format = "YYYY-MM-DD";
  const [threeMonths, thisYear] = extendedReportingPeriods(today, mm);
  return [
    { value: "this", label: mm ? "ယခုလ" : "This Month", start: month.format(format), end: today },
    { value: "last", label: mm ? "ပြီးခဲ့သည့်လ" : "Last Month", start: month.subtract(1, "month").format(format), end: month.subtract(1, "day").format(format) },
    threeMonths,
    { value: "six", label: mm ? "နောက်ဆုံး ၆ လ" : "Last Six Months", start: month.subtract(5, "month").format(format), end: today },
    thisYear,
  ];
}

export function OverviewFilters(props: Props) {
  const { scope, mm, disabled: reportUnavailable, onExport } = props;
  // Keep the server's reporting period separate from the user's selection.
  const [defaults] = useState({ start: scope.start, end: scope.end });
  const [dates, setDates] = useState(defaults);
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null);
  const periods = reportingPeriods(defaults.end, mm);
  const matchingPeriods = periods.filter(p => p.start === dates.start && p.end === dates.end);
  const selectedPeriod = matchingPeriods.find(p => p.value === chosenPeriod) ?? matchingPeriods[0];
  const levels = new Map<number, string>();
  if (!props.resident) {
    for (const f of props.d.floors) {
      if (!scope.tower || f.buildingId === scope.tower) {
        levels.set(f.level, f.name || (mm ? "အထပ် " : "Floor ") + f.level);
      }
    }
  }

  function changeDates(next: Dates, period: string | null = null) {
    const cleared = !next.start && !next.end;
    setChosenPeriod(period);
    setDates(cleared ? defaults : next);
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

  return <div className={props.executive ? s.executive : s.filters} data-dashboard-filters>
    <div className={s.dates}>
      <div className={s.periodGroup}>
      <IconCalendarEvent aria-hidden />
      <Select className={`${s.select} ${s.period}`}
        aria-label={mm ? "အစီရင်ခံစာကာလ" : "Reporting period"}
        placeholder={mm ? "စိတ်ကြိုက်ကာလ" : "Custom range"}
        value={selectedPeriod?.value ?? null} allowDeselect={false}
        data={periods.map(({ value, label }) => ({ value, label }))}
        onChange={value => {
          const period = periods.find(p => p.value === value);
          if (period) changeDates({ start: period.start, end: period.end }, period.value);
        }}
      />
      </div>
      <span className={s.periodDivider} aria-hidden="true" />
      <div className={s.range}>
      <DatePickerInput className={s.dateField} aria-label="From Date" placeholder="From Date"
        rightSection={<IconCalendarEvent aria-hidden />} rightSectionPointerEvents="none"
        value={dates.start ? toPickerDate(dates.start) : null} locale={mm ? "my" : "en"} valueFormat="DD MMM YYYY"
        onChange={value => changeDates({ ...dates, start: value ? appDayjs(fromPickerDate(value)).format("YYYY-MM-DD") : "" })} />
      <span aria-hidden>{props.executive ? "–" : "~"}</span>
      <DatePickerInput className={s.dateField} aria-label="To Date" placeholder="To Date"
        rightSection={<IconCalendarEvent aria-hidden />} rightSectionPointerEvents="none"
        value={dates.end ? toPickerDate(dates.end) : null} locale={mm ? "my" : "en"} valueFormat="DD MMM YYYY"
        onChange={value => changeDates({ ...dates, end: value ? appDayjs(fromPickerDate(value)).format("YYYY-MM-DD") : "" })} />
      </div>
    </div>
    <div className={s.field}><IconBuildingSkyscraper aria-hidden />
      <Select className={s.select} aria-label="Tower" allowDeselect={false}
        value={scope.tower || "__all__"} onChange={value => changeTower(value === "__all__" ? "" : value ?? "")}
        data={[{ value: "__all__", label: mm ? "တာဝါအားလုံး" : "All towers" }, ...props.d.buildings.map(b => ({ value: b.id, label: b.name }))]} />
    </div>
    {props.resident ? <div className={s.field}><IconUsers aria-hidden />
      <Select className={s.select} aria-label="Resident type" allowDeselect={false}
        value={props.scope.type || "__all__"} onChange={value => props.setScope({ ...props.scope, type: value === "__all__" ? "" : value ?? "" })}
        data={[{ value: "__all__", label: mm ? "နေထိုင်သူအမျိုးအစားအားလုံး" : "All resident types" }, ...props.d.types.map(t => ({ value: t.id, label: t.name }))]} />
    </div> : <div className={s.field}><IconStack2 aria-hidden />
      <Select className={s.select} aria-label="Floor" allowDeselect={false}
        value={props.scope.floor || "__all__"} onChange={value => props.setScope({ ...props.scope, floor: value === "__all__" ? "" : value ?? "" })}
        data={[{ value: "__all__", label: mm ? "အထပ်အားလုံး" : "All floors" }, ...Array.from(levels, ([level, name]) => ({ value: String(level), label: name }))]} />
    </div>}
    <DashboardExportMenu mm={mm} onExport={exportReport} raised={props.executive}
      disabled={!dates.start || !dates.end || reportUnavailable} />
  </div>;
}
