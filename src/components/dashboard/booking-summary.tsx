import { useState } from "react";
import { Button, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCalendar, IconCalendarEvent, IconChartBar, IconCircleCheck, IconHourglass } from "@tabler/icons-react";
import { BOOKING_KINDS, type CalendarBooking } from "@/lib/amenity-calendar";
import { bookingStatusColors, bookingStatuses } from "@/lib/amenity-booking-status";
import { appDayjs } from "@/lib/date-time";
import { exportDashboard, heading, header, type ExportFormat } from "@/lib/client/dashboard-export";
import { OverviewCards } from "./overview-cards";
import { DashboardCard } from "./dashboard-card";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import { DashboardExportMenu } from "./dashboard-export-menu";
import { extendedReportingPeriods } from "./extended-reporting-periods";
import controls from "./overview-filters.module.css";
import overview from "./overview-style.module.css";
import s from "./booking-summary.module.css";

export function monthRange(day: string) {
  const date = appDayjs(day);
  return { start: date.startOf("month").format("YYYY-MM-DD"), end: date.endOf("month").format("YYYY-MM-DD") };
}

type Range = ReturnType<typeof monthRange>;
const residentTowers = ["Tower A", "Tower B"];
const categories: Record<CalendarBooking["kind"], string> = {
  GYM: "Gym", POOL: "Swimming Pool", MEETING: "Meeting Room", BBQ: "BBQ", EVENT: "Event",
};
type Filters = { tower: string; facility: string; status: string };
type SummaryProps = { mm: boolean; today: string; scheduled: CalendarBooking[] };

export function BookingFilters({ mm, today, scheduled, data, filters, setFilters, range, onRange, statuses }: SummaryProps & {
  data: CalendarBooking[];
  filters: Filters;
  setFilters: (filters: Filters) => void;
  range: Range;
  onRange: (range: Range) => void;
  statuses?: Record<string, string>;
}) {
  const [draft, setDraft] = useState<Range | null>(null);
  const [chosenPeriod, setChosenPeriod] = useState<number | null>(null);
  const dates = draft ?? range;
  const current = monthRange(today);
  const previous = monthRange(appDayjs(today).subtract(1, "month").format("YYYY-MM-DD"));
  const nextEnd = appDayjs(today).add(1, "month").endOf("month").format("YYYY-MM-DD");
  const extended = extendedReportingPeriods(today, mm);
  const presets = [current, previous, { start: today, end: today }, { start: current.start, end: nextEnd }, ...extended];
  const matchesDates = (p: Range) => p.start === dates.start && p.end === dates.end;
  const selected = chosenPeriod !== null && matchesDates(presets[chosenPeriod])
    ? chosenPeriod : presets.findIndex(matchesDates);
  function change(next: Range, period: number | null = null) {
    if (!next.start || !next.end || next.start > next.end || next.end > appDayjs(next.start).add(1, "year").format("YYYY-MM-DD")) {
      setDraft(next);
      return;
    }
    setDraft(null);
    setChosenPeriod(period);
    onRange({ start: next.start, end: next.end });
  }
  const labels = {
    tower: mm ? "တာဝါအားလုံး" : "All resident towers",
    facility: mm ? "နေရာအားလုံး" : "All facilities",
    status: mm ? "အခြေအနေအားလုံး" : "All statuses",
  };
  async function download(format: ExportFormat) {
    try {
      await exportDashboard(format, [
        heading("Booking Dashboard", { Start: range.start, End: range.end, "Time zone": "Myanmar time" }),
        header("Bookings", "Code", "Booking type", "Facility", "Resident tower", "Start", "End", "Guests", "Status"),
        ...scheduled.map(b => [b.code, categories[b.kind], b.facility, b.tower ?? "—", b.startAt, b.endAt ?? "", b.guests, b.status]),
      ], range.end, "bookings");
    } catch {
      notifications.show({ color: "red", message: mm ? "ထုတ်ယူ၍မရပါ" : "Export failed" });
    }
  }
  return <div className={`${controls.filters} ${s.filters}`}>
    <div className={controls.dates}>
      <IconCalendarEvent aria-hidden />
      <select aria-label="Period" value={selected} onChange={e => {
        const period = Number(e.target.value);
        change(presets[period], period);
      }}>
        <option value={-1} disabled>{mm ? "သတ်မှတ်ကာလ" : "Custom"}</option>
        <option value={0}>{mm ? "ယခုလ" : "This month"}</option>
        <option value={1}>{mm ? "ပြီးခဲ့သည့်လ" : "Last month"}</option>
        <option value={2}>{mm ? "ယနေ့" : "Today"}</option>
        <option value={3}>{mm ? "ယခုလနှင့် နောက်လ" : "This & next month"}</option>
        {extended.map((period, index) => <option key={period.value} value={index + 4}>{period.label}</option>)}
      </select>
      {(["start", "end"] as const).map(key => <input key={key} aria-label={key === "start" ? "Start date" : "End date"}
        type="date" value={dates[key]} onChange={e => change({ ...dates, [key]: e.target.value })} />)}
    </div>
    {(["tower", "facility", "status"] as const).map(key => {
      const options = new Set(data.map(b => b[key] ?? "—"));
      if (key === "tower") residentTowers.forEach(name => options.add(name));
      if (filters[key] && !(key === "facility" && filters[key].startsWith("kind:"))) options.add(filters[key]);
      return <label key={key} className={controls.field}>
        <select aria-label={labels[key]} value={filters[key]} onChange={e => setFilters({ ...filters, [key]: e.target.value })}>
          <option value="">{labels[key]}</option>
          {key === "facility" ? <>
            <optgroup label={mm ? "ဘွတ်ကင်အမျိုးအစား" : "Booking type"}>
              {BOOKING_KINDS.map(kind => <option key={kind} value={`kind:${kind}`}>{categories[kind]}</option>)}
            </optgroup>
            <optgroup label={mm ? "နေရာ" : "Facility"}>
              {[...options].sort().map(v => <option key={v} value={v}>{v}</option>)}
            </optgroup>
          </> : (key === "status" ? bookingStatuses : [...options].sort())
            .map(v => <option key={v} value={v}>{key === "status" ? statuses?.[v] ?? v : v}</option>)}
        </select>
      </label>;
    })}
    <DashboardExportMenu mm={mm} onExport={download} disabled={!scheduled.length || !!draft} />
    {draft && <Group style={{gridColumn: "1 / -1"}}>
      <Text role="alert" size="sm" c="red">{mm ? "တစ်နှစ်အတွင်း ရက်အပိုင်းအခြား ရွေးပါ" : "Choose a valid range of up to one year to apply dates."}</Text>
      <Button size="compact-xs" variant="subtle" onClick={() => setDraft(null)}>{mm ? "ပြန်ထားရန်" : "Reset dates"}</Button>
    </Group>}
  </div>;
}

const palette = ["var(--schedule-accent)", "#52b5b4", "#9775fa", "#ffa94d", "#4c93d8", "#84b851"];

function increment(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

export function BookingSummary({ scheduled, today, mm }: SummaryProps) {
  const towers = new Map<string, number>(residentTowers.map(name => [name, 0]));
  const days = new Map<string, number>();
  const facilities = new Map(BOOKING_KINDS.map(kind => [kind, new Map<string, number>()] as const));
  let max = 1;
  for (const b of scheduled) {
    const tower = b.tower ?? (mm ? "မသတ်မှတ်ထား" : "Unassigned");
    increment(towers, tower);
    increment(days, b.startAt.slice(0, 10));
    const cells = facilities.get(b.kind)!;
    increment(cells, tower);
    max = Math.max(max, cells.get(tower)!);
  }
  const rows = [...facilities].map(([kind, cells]) => ({
    name: categories[kind], cells, total: [...cells.values()].reduce((a, b) => a + b, 0),
  }));
  const peak = Math.max(...rows.map(row => row.total));
  const leaders = rows.filter(row => row.total > 0 && row.total === peak);
  const busiest = [...days].sort((a, b) => b[1] - a[1])[0];
  const total = scheduled.length;
  const totalLabel = mm ? "စုစုပေါင်း" : "Total";
  let offset = 0;
  const shares = [...towers].sort(([a], [b]) => a.localeCompare(b)).map(([name, count], i) => {
    const percent = total ? count * 100 / total : 0;
    const color = palette[i] ?? `hsl(${i * 137.5} 55% 55%)`;
    const stop = `${color} ${offset}% ${offset + percent}%`;
    offset += percent;
    return { name, count, percent, color, stop };
  });
  const href = "#booking-calendar";
  const columns: DataTableColumn<(typeof rows)[number]>[] = [
    { key: "facility", label: mm ? "နေရာ" : "Facility", render: row => row.name, footer: totalLabel },
    ...shares.map(t => ({
      key: t.name, label: t.name, align: "center" as const, footer: t.count,
      render: (row: (typeof rows)[number]) => row.cells.get(t.name) ?? 0,
      cellStyle: (row: (typeof rows)[number]) => {
        const count = row.cells.get(t.name) ?? 0;
        return count ? { background: `color-mix(in srgb, var(--schedule-accent) ${7 + 28 * count / max}%, transparent)` } : undefined;
      },
    })),
    { key: "total", label: totalLabel, align: "center", render: row => row.total, footer: total },
  ];
  return <>
    <OverviewCards showChevron cards={[
      { href, label: mm ? "ဘွတ်ကင်စုစုပေါင်း" : "Total bookings", value: total, icon: IconCalendar, iconColor: "red" },
      { href, label: mm ? "ခွင့်ပြုပြီး" : "Approved", value: scheduled.filter(b => b.status === "Approved").length, icon: IconCircleCheck, iconColor: bookingStatusColors.Approved },
      { href, label: mm ? "ခွင့်ပြုချက်စောင့်ဆိုင်းဆဲ" : "Pending approval", value: scheduled.filter(b => b.status === "Pending").length, icon: IconHourglass, iconColor: bookingStatusColors.Pending },
      { href, label: mm ? "ယနေ့ဘွတ်ကင်များ" : "Today’s bookings", value: days.get(today) ?? 0, note: appDayjs(today).format("D MMM YYYY"), icon: IconCalendarEvent, iconColor: "teal" },
    ]} />
    <div className={`${overview.panels} ${s.panels}`}>
      <DashboardCard className={s.tablePanel} headerClassName={s.tableHeader} title={mm ? "တာဝါအလိုက် နေရာဘွတ်ကင်များ" : "Facility demand by resident tower"}>
        <ResponsiveDataTable label={mm ? "တာဝါအလိုက် နေရာဘွတ်ကင်များ" : "Facility demand by resident tower"}
          rows={rows} rowKey={row => row.name} columns={columns} />
      </DashboardCard>
      <Stack gap="xs" style={{minWidth: 0}}>
        <DashboardCard title={mm ? "တာဝါအလိုက် ဘွတ်ကင်အချိုး" : "Booking share by tower"}>
          <Group justify="center" mt="sm" gap="xl">
            <div className={s.ring} style={{background: total ? `conic-gradient(${shares.map(t => t.stop).join(",")})` : "var(--overview-line)"}}>
              <div><strong>{total}</strong>{totalLabel}</div>
            </div>
            <Stack gap={6}>{shares.map(t => <Group key={t.name} gap="xs">
              <i className={s.dot} style={{background: t.color}} />{t.name} <b>{t.count} ({t.percent.toFixed(1)}%)</b>
            </Group>)}</Stack>
          </Group>
        </DashboardCard>
        <DashboardCard className={s.insights} title={mm ? "ဘွတ်ကင် အနှစ်ချုပ်" : "Demand insights"}>
          <p><IconChartBar />{mm ? "အများဆုံး" : "Top demand"} · {leaders.length ? leaders.map(r => r.name).join(", ") + " — " : ""}{leaders[0]?.total ?? 0}{leaders.length > 1 && (mm ? " ခုစီ" : " each")}</p>
          <p><IconCalendarEvent />{mm ? "ဘွတ်ကင်အများဆုံးရက်" : "Busiest date"} · {busiest ? appDayjs(busiest[0]).format("ddd, D MMM YYYY") + " — " : ""}{busiest?.[1] ?? 0}</p>
        </DashboardCard>
      </Stack>
    </div>
  </>;
}
