"use client";

import { useMemo, useState } from "react";
import { IconBuilding, IconChevronRight, IconClock, IconUsers } from "@tabler/icons-react";
import { Alert, Badge, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "@/hooks/useTranslation";
import { bookingDays, type CalendarBooking } from "@/lib/amenity-calendar";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import type { DashboardSource } from "@/lib/menu-dashboards";
import { MonthCalendar } from "./month-calendar";
import { BookingSummary, BookingFilters, monthRange } from "./booking-summary";
import Link from "next/link";
import styles from "./schedule.module.css";
import overview from "./overview-style.module.css";

const statusColors = { Pending: "orange", Approved: "grape", Confirmed: "teal", Completed: "green", Cancelled: "gray", Rejected: "red" };
const statusNames = { Pending: "စောင့်ဆိုင်းဆဲ", Approved: "ခွင့်ပြုပြီး", Confirmed: "အတည်ပြုပြီး", Completed: "ပြီးဆုံး", Cancelled: "ပယ်ဖျက်ပြီး", Rejected: "ငြင်းပယ်ပြီး" };
const words = {
  en: {
    title: "Booking Dashboard", calendar: "Booking calendar", today: "Today", month: "Month", previousMonth: "Previous month", nextMonth: "Next month",
    emptyDay: "No bookings for this date.", emptyMonth: "No bookings this month.", loading: "Loading bookings…", unavailable: "Bookings could not be loaded.", retry: "Retry",
    eventCount: (count: number) => `${count} ${count === 1 ? "booking" : "bookings"}`, more: (count: number) => `+${count} more`, jump: (month: string) => `Go to ${month}`,
    resident: "Resident", unit: "Unit", guests: "Guests", trainer: "Personal trainer", yes: "Yes", no: "No",
  },
  mm: {
    title: "ဘွတ်ကင် ဒက်ရှ်ဘုတ်", calendar: "ဘွတ်ကင် ပြက္ခဒိန်", today: "ယနေ့", month: "လ", previousMonth: "ယခင်လ", nextMonth: "နောက်လ",
    emptyDay: "ဤနေ့အတွက် ဘွတ်ကင်မရှိပါ။", emptyMonth: "ယခုလအတွက် ဘွတ်ကင်မရှိပါ။", loading: "ဘွတ်ကင်များ ရယူနေသည်…", unavailable: "ဘွတ်ကင်များ ရယူ၍မရပါ။", retry: "ပြန်စမ်းရန်",
    eventCount: (count: number) => `ဘွတ်ကင် ${count} ခု`, more: (count: number) => `နောက်ထပ် ${count} ခု`, jump: (month: string) => `${month} သို့ သွားရန်`,
    resident: "နေထိုင်သူ", unit: "အခန်း", guests: "ဧည့်သည်", trainer: "သီးသန့်နည်းပြ", yes: "ရှိ", no: "မရှိ",
  },
};

export function AmenityBookingCalendar({ sources }: { sources: DashboardSource[] }) {
  const { lang } = useTranslation();
  const t = words[lang === "mm" ? "mm" : "en"];
  const today = appDayjs().format("YYYY-MM-DD");
  const [selectedDay, setSelectedDay] = useState(today);
  const month = selectedDay.slice(0, 7);
  const [range, setRange] = useState(() => monthRange(today));
  const [filters, setFilters] = useState({ tower: "", facility: "", status: "" });
  const first = range.start.slice(0, 7);
  const last = range.end.slice(0, 7);
  const query = useQuery({
    queryKey: first === last ? ["amenity-calendar", first] : ["amenity-calendar", first, last],
    queryFn: () => api<CalendarBooking[]>(`/api/amenity-calendar?month=${first}&through=${last}`),
    enabled: sources.length > 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const filtered = useMemo(() => (query.data ?? []).filter(b =>
    (!filters.tower || (b.tower ?? "—") === filters.tower) &&
    (!filters.facility || filters.facility === `kind:${b.kind}` || b.facility === filters.facility) &&
    (!filters.status || b.status === filters.status)
  ), [query.data, filters]);
  // The API serializes timestamps in Myanmar time. Count each start once.
  const scheduled = filtered.filter(b => b.startAt.slice(0, 10) >= range.start && b.startAt.slice(0, 10) <= range.end);
  const events = useMemo(() => filtered.flatMap((booking) => {
    if (booking.startAt.slice(0, 7) > month || (booking.endAt ?? booking.startAt).slice(0, 7) < month) return [];
    const start = appDayjs(booking.startAt);
    const end = booking.endAt ? appDayjs(booking.endAt) : null;
    const time = end && !end.isSame(start, "day")
      ? `${start.format("D MMM HH:mm")} – ${end.format("D MMM HH:mm")}`
      : [start.format("HH:mm"), end?.format("HH:mm")].filter(Boolean).join(" – ");
    return bookingDays(booking, month).filter(date => date >= range.start && date <= range.end).map((date) => ({
      id: booking.id, date, title: booking.facility, status: booking.status, time,
      href: `/dashboard/resource-form/${booking.kind.toLowerCase()}-bookings/${encodeURIComponent(booking.id)}?returnTo=/dashboard/overview/amenities`,
      startTime: date === start.format("YYYY-MM-DD") ? start.format("HH:mm") : undefined,
      description: `${booking.code} · ${time}`, tooltip: `${booking.facility} · ${time} · ${booking.status}`, booking,
    }));
  }), [month, filtered, range]);

  function selectDay(day: string) {
    if (day.slice(0, 7) !== month && day.slice(0, 7) === first && day < range.start && day !== today) {
      setSelectedDay(range.start);
      return;
    }
    if (day < range.start || day > range.end) setRange(monthRange(day));
    setSelectedDay(day);
  }
  const mm = lang === "mm";
  const dayEvents = events.filter(event => event.date === selectedDay);

  return (
    <Stack gap="md" className={`${styles.schedulePage} ${overview.overview} ${styles.booking}`}>
      <header>
        <Title order={1} size="h2">{t.title}</Title>
        <p>{mm ? "ဘွတ်ကင် စတင်ရက်အလိုက် အသုံးပြုမှုနှင့် အချိန်ဇယား" : "Facility demand and bookings by scheduled start date"}</p>
      </header>
      <BookingFilters key={month} {...{mm, today, range, filters, setFilters, scheduled}} data={query.data ?? []}
        statuses={mm ? statusNames : undefined}
        onRange={next => {
          setRange(next);
          setSelectedDay(today >= next.start && today <= next.end ? today : next.start);
        }} />
      <BookingSummary {...{mm, today, scheduled}} />
      <div id="booking-calendar" className={styles.bookingLayout}>
      <Paper p={{ base: "sm", sm: "md" }} radius="md" withBorder className={[styles.schedulePanel,overview.surface].join(" ")}>
        {query.isError && <Alert mb="sm" color="red" title={t.unavailable}><Button size="compact-xs" onClick={() => void query.refetch()}>{t.retry}</Button></Alert>}
        <MonthCalendar externalAgenda events={events} today={today} selectedDay={selectedDay} onSelectDay={selectDay}
          legend={Object.entries(statusColors).filter(([status]) => events.some(event => event.status === status)).map(([status, color]) =>
            <span key={status} className={styles.legendItem}>
              <i style={{ background: `var(--mantine-color-${color}-6)` }} />
              {lang === "mm" ? statusNames[status as keyof typeof statusNames] : status}
            </span>
          )}
          agendaId="booking-day-agenda" locale={lang === "mm" ? "my" : "en"} statusColors={statusColors}
          labels={{ ...t, emptyMonth: query.isLoading ? t.loading : query.isError ? t.unavailable : t.emptyMonth }}
        />
      </Paper>
      <aside id="booking-day-agenda" tabIndex={-1} className={`${overview.surface} ${styles.bookingAgenda}`}>
        <Stack gap="sm" key={selectedDay}>
          <Group component="header" justify="space-between" align="baseline" gap="xs" aria-live="polite">
            <Title order={2} c="var(--schedule-accent)">{appDayjs(selectedDay).locale(mm ? "my" : "en").format("dddd, D MMM")}</Title>
            <Text size="sm" c="dimmed">{t.eventCount(dayEvents.length)}</Text>
          </Group>
          {!dayEvents.length && <Text size="sm" c="dimmed">{query.isLoading ? t.loading : query.isError ? t.unavailable : t.emptyDay}</Text>}
          {dayEvents.map(({ booking, time, status, href }) => (
            <Paper key={booking.id} p="sm" radius="md" withBorder className={styles.agendaCard}>
              <Stack gap="xs">
                <Group justify="space-between" gap="xs">
                  <Text fw={700}>{booking.facility}</Text>
                  <Badge variant="light" color={statusColors[status as keyof typeof statusColors] ?? "gray"}>
                    {mm ? statusNames[status as keyof typeof statusNames] ?? status : status}
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed">{booking.code} · {t.resident} {booking.resident ?? "—"}</Text>
                <Group gap="xs" wrap="nowrap"><IconClock size={17} aria-hidden />{time}</Group>
                <Group gap="xs" wrap="nowrap"><IconBuilding size={17} aria-hidden />{t.unit} {booking.unit ?? "—"}{booking.tower && ` · ${booking.tower}`}</Group>
                <Group gap="xs" wrap="nowrap"><IconUsers size={17} aria-hidden />{t.guests} {booking.guests}{booking.kind === "GYM" && ` · ${t.trainer} ${booking.trainer ? t.yes : t.no}`}</Group>
                {booking.note && <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>{booking.note}</Text>}
                <Link className={styles.bookingLink} href={href}>
                  {mm ? "ဘွတ်ကင်ကြည့်ရန်" : "View booking"}<IconChevronRight size={17} aria-hidden />
                </Link>
              </Stack>
            </Paper>
          ))}
        </Stack>
      </aside>
      </div>
    </Stack>
  );
}
