"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useMemo, useState } from "react";
import { IconClock } from "@tabler/icons-react";
import { Alert, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "@/hooks/useTranslation";
import { bookingDays, type CalendarBooking } from "@/lib/amenity-calendar";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import type { DashboardSource } from "@/lib/menu-dashboards";
import { MonthCalendar } from "./month-calendar";
import styles from "./schedule.module.css";
import overview from "./overview-style.module.css";

const statusColors = { Pending: "orange", Approved: "grape", Confirmed: "teal", Completed: "green", Cancelled: "gray", Rejected: "red" };
const statusNames = { Pending: "စောင့်ဆိုင်းဆဲ", Approved: "ခွင့်ပြုပြီး", Confirmed: "အတည်ပြုပြီး", Completed: "ပြီးဆုံး", Cancelled: "ပယ်ဖျက်ပြီး", Rejected: "ငြင်းပယ်ပြီး" };
const words = {
  en: {
    title: "Booking Dashboard", calendar: "Booking calendar", today: "Today", month: "Month", previousMonth: "Previous month", nextMonth: "Next month",
    emptyDay: "No bookings for this date.", emptyMonth: "No bookings this month.", loading: "Loading bookings…", unavailable: "Bookings could not be loaded.", retry: "Retry",
    eventCount: (count: number) => `${count} ${count === 1 ? "booking" : "bookings"}`, more: (count: number) => `+${count} more`, jump: (month: string) => `Go to ${month}`,
    resident: "Resident", unit: "Unit", guests: "Guests", trainer: "Personal trainer", yes: "Yes", no: "No", time: "Myanmar time",
  },
  mm: {
    title: "ဘွတ်ကင် ဒက်ရှ်ဘုတ်", calendar: "ဘွတ်ကင် ပြက္ခဒိန်", today: "ယနေ့", month: "လ", previousMonth: "ယခင်လ", nextMonth: "နောက်လ",
    emptyDay: "ဤနေ့အတွက် ဘွတ်ကင်မရှိပါ။", emptyMonth: "ယခုလအတွက် ဘွတ်ကင်မရှိပါ။", loading: "ဘွတ်ကင်များ ရယူနေသည်…", unavailable: "ဘွတ်ကင်များ ရယူ၍မရပါ။", retry: "ပြန်စမ်းရန်",
    eventCount: (count: number) => `ဘွတ်ကင် ${count} ခု`, more: (count: number) => `နောက်ထပ် ${count} ခု`, jump: (month: string) => `${month} သို့ သွားရန်`,
    resident: "နေထိုင်သူ", unit: "အခန်း", guests: "ဧည့်သည်", trainer: "သီးသန့်နည်းပြ", yes: "ရှိ", no: "မရှိ", time: "မြန်မာစံတော်ချိန်",
  },
};

export function AmenityBookingCalendar({ sources }: { sources: DashboardSource[] }) {
  const { lang } = useTranslation();
  const t = words[lang === "mm" ? "mm" : "en"];
  const today = appDayjs().format("YYYY-MM-DD");
  const [selectedDay, setSelectedDay] = useState(today);
  const month = selectedDay.slice(0, 7);
  const query = useQuery({
    queryKey: ["amenity-calendar", month],
    queryFn: () => api<CalendarBooking[]>(`/api/amenity-calendar?month=${month}`),
    enabled: sources.length > 0,
  });
  const events = useMemo(() => (query.data ?? []).flatMap((booking) => {
    const start = appDayjs(booking.startAt);
    const end = booking.endAt ? appDayjs(booking.endAt) : null;
    const time = end && !end.isSame(start, "day")
      ? `${start.format("D MMM HH:mm")} – ${end.format("D MMM HH:mm")}`
      : [start.format("HH:mm"), end?.format("HH:mm")].filter(Boolean).join(" – ");
    return bookingDays(booking, month).map((date) => ({
      id: booking.id, date, title: booking.facility, status: booking.status,
      startTime: date === start.format("YYYY-MM-DD") ? start.format("HH:mm") : undefined,
      description: `${booking.code} · ${time}`, tooltip: `${booking.facility} · ${time} · ${booking.status}`, booking,
    }));
  }), [month, query.data]);

  return (
    <Stack gap="md" className={`${styles.schedulePage} ${overview.overview} ${styles.booking}`}>
      <VisitorBreadcrumb />
      <Group justify="space-between" gap="xs">
        <Title order={1} size="h2">{t.title}</Title>
        <Group gap={6} c="dimmed"><IconClock size={16} aria-hidden /><Text size="sm">{t.time}</Text></Group>
      </Group>
      <Paper p={{ base: "sm", sm: "md" }} radius="md" withBorder className={[styles.schedulePanel,overview.surface].join(" ")}>
        {query.isError && <Alert mb="sm" color="red" title={t.unavailable}><Button size="compact-xs" onClick={() => void query.refetch()}>{t.retry}</Button></Alert>}
        <MonthCalendar events={events} today={today} selectedDay={selectedDay} onSelectDay={setSelectedDay}
          legend={Object.entries(statusColors).filter(([status]) => events.some(event => event.status === status)).map(([status, color]) =>
            <span key={status} className={styles.legendItem}>
              <i style={{ background: `var(--mantine-color-${color}-6)` }} />
              {lang === "mm" ? statusNames[status as keyof typeof statusNames] : status}
            </span>
          )}
          agendaId="booking-day-agenda" locale={lang === "mm" ? "my" : "en"} statusColors={statusColors}
          labels={{ ...t, emptyMonth: query.isFetching ? t.loading : query.isError ? t.unavailable : t.emptyMonth }}
          renderDetails={({ booking }) => <>
            <Text size="sm">{t.resident} {booking.resident ?? "—"} · {t.unit} {booking.unit ?? "—"}</Text>
            <Text size="xs" c="dimmed">{t.guests} {booking.guests}{booking.kind === "GYM" && ` · ${t.trainer} ${booking.trainer ? t.yes : t.no}`}</Text>
            {booking.note && <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>{booking.note}</Text>}
          </>}
        />
      </Paper>
    </Stack>
  );
}
