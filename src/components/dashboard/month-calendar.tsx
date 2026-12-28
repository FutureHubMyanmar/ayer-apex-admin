"use client";

import { useMemo } from "react";

import type { ReactNode } from "react";
import Link from "next/link";
import { ActionIcon, Badge, Box, Button, Group, Paper, Stack, Table, Text, UnstyledButton } from "@mantine/core";
import { MonthPickerInput } from "@mantine/dates";
import { IconCalendar, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import "dayjs/locale/my";
import { APP_TIME_ZONE, appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "./schedule.module.css";

type CalendarLabels = Record<"calendar" | "today" | "month" | "previousMonth" | "nextMonth" | "emptyDay" | "emptyMonth", string> & {
  eventCount: (count: number) => string;
  more: (count: number) => string;
  jump: (month: string) => string;
};

type CalendarEvent = { id: string; date: string; title: string; description: string; tooltip?: string; status: string; href?: string; startTime?: string };
const EVENTS_PER_CELL = 2;
const dateKey = (date: ReturnType<typeof appDayjs>) => date.format("YYYY-MM-DD");

export function MonthCalendar<T extends CalendarEvent>({ events, today, selectedDay, onSelectDay, locale, labels: t, statusColors, renderActions, renderDetails, agendaId, legend, externalAgenda }: {
  externalAgenda?: boolean;
  legend?: ReactNode;
  events: T[];
  today: string;
  selectedDay: string;
  onSelectDay: (date: string) => void;
  locale: string;
  labels: CalendarLabels;
  statusColors: Record<string, string>;
  agendaId: string;
  renderActions?: (event: T) => ReactNode;
  renderDetails?: (event: T) => ReactNode;
}) {
  const selectedDate = appDayjs(selectedDay);
  const month = selectedDate.startOf("month");
  const monthKey = month.format("YYYY-MM");
  const leadingDays = (month.day() + 6) % 7;
  const firstWeekday = month.subtract(leadingDays, "day");
  const weekCount = Math.ceil((leadingDays + month.daysInMonth()) / 7);
  const weekdayFormatter = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: APP_TIME_ZONE }), [locale]);
  const dateFormatter = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: APP_TIME_ZONE }), [locale]);

  const byDay = new Map<string, T[]>();
  for (const event of events) {
    const sameDay = byDay.get(event.date) ?? [];
    sameDay.push(event);
    byDay.set(event.date, sameDay);
  }

  const eventDays = Array.from(byDay.keys()).sort();
  const hasMonthEvents = eventDays.some((day) => day.startsWith(monthKey));
  const otherEventDay = eventDays.find((day) => day.slice(0, 7) > monthKey) ?? eventDays.at(-1);
  const selectedEvents = byDay.get(selectedDay) ?? [];

  const showMonth = (date: ReturnType<typeof appDayjs>) => {
    const key = date.format("YYYY-MM");
    onSelectDay(eventDays.find((day) => day.startsWith(key)) ?? dateKey(date.startOf("month")));
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="xs" className={styles.periodToolbar}>
        <Group gap={4} wrap="nowrap">
          <ActionIcon variant="default" radius="md" size="input-sm" aria-label={t.previousMonth} onClick={() => showMonth(month.subtract(1, "month"))}>
            <IconChevronLeft size={18} />
          </ActionIcon>
          <MonthPickerInput
            aria-label={t.month}
            radius="md"
            value={toPickerDate(month.toDate())}
            onChange={(value) => { if (value) showMonth(appDayjs(fromPickerDate(value))); }}
            valueFormat="MMMM YYYY"
            locale={locale}
            leftSection={<IconCalendar size={16} aria-hidden="true" />}
            leftSectionPointerEvents="none"
            w={{ base: 152, xs: 168 }}
          />
          <ActionIcon variant="default" radius="md" size="input-sm" aria-label={t.nextMonth} onClick={() => showMonth(month.add(1, "month"))}>
            <IconChevronRight size={18} />
          </ActionIcon>
        </Group>
        {legend && <div className={styles.legend}>{legend}</div>}
        <Button variant="light" color={legend ? "var(--ayer-accent)" : undefined} radius="md" size="sm" px={{ base: "xs", xs: "sm" }} onClick={() => onSelectDay(today)}>{t.today}</Button>
      </Group>

      <Box className={styles.calendarFrame}>
        <Table layout="fixed" withColumnBorders aria-label={t.calendar} className={styles.calendar}>
          <Table.Thead>
            <Table.Tr>
              {Array.from({ length: 7 }, (_, column) => (
                <Table.Th key={column} scope="col">{weekdayFormatter.format(firstWeekday.add(column, "day").toDate())}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody key={monthKey}>
            {Array.from({ length: weekCount }, (_, week) => (
              <Table.Tr key={week}>
                {Array.from({ length: 7 }, (_, column) => {
                  const date = firstWeekday.add(week * 7 + column, "day");
                  const key = dateKey(date);
                  if (!date.isSame(month, "month")) return <Table.Td key={key} className={styles.outsideDay} aria-hidden="true"><span className={styles.adjacent}>{date.date()}</span></Table.Td>;
                  const dayEvents = byDay.get(key) ?? [];
                  return (
                    <Table.Td key={key} className={styles.day} data-selected={selectedDay === key || undefined}>
                      <UnstyledButton
                        className={styles.dayButton}
                        onClick={() => onSelectDay(key)}
                        aria-current={key === today ? "date" : undefined}
                        aria-pressed={selectedDay === key}
                        aria-label={`${dateFormatter.format(date.toDate())}, ${t.eventCount(dayEvents.length)}`}
                      >
                        <span className={styles.dayNumber}>{date.date()}</span>
                        {dayEvents.length > 0 && <span className={styles.dayCount}>{dayEvents.length}</span>}
                      </UnstyledButton>
                      <div className={styles.events}>
                        {dayEvents.slice(0, EVENTS_PER_CELL).map((event) => {
                          const color = statusColors[event.status] ?? "gray";
                          const props = {
                            className: styles.event,
                            title: event.tooltip ?? `${event.title} · ${event.status}`,
                            style: {
                              backgroundColor: `var(--mantine-color-${color}-light)`,
                              borderInlineStartColor: `var(--mantine-color-${color}-filled)`,
                            },
                          };
                          const label = <>{event.startTime && <time className={styles.startTime}>{event.startTime}</time>}{event.title}</>;
                          return event.href
                            ? <UnstyledButton key={event.id} component={Link} href={event.href} prefetch={false} {...props}>{label}</UnstyledButton>
                            : <UnstyledButton key={event.id} component="a" href={`#${agendaId}`} onClick={() => onSelectDay(key)} {...props}>{label}</UnstyledButton>;
                        })}
                        {dayEvents.length > EVENTS_PER_CELL && (
                          <UnstyledButton component="a" href={`#${agendaId}`} className={styles.more} onClick={() => onSelectDay(key)}>
                            {t.more(dayEvents.length - EVENTS_PER_CELL)}
                          </UnstyledButton>
                        )}
                      </div>
                    </Table.Td>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Box>

      {!hasMonthEvents && (
        <Group justify="space-between" gap="xs" className={styles.emptyState}>
          <Text size="sm" c="dimmed">{t.emptyMonth}</Text>
          {otherEventDay && (
            <Button variant="light" size="xs" onClick={() => onSelectDay(otherEventDay)}>
              {t.jump(appDayjs(otherEventDay).locale(locale).format("MMMM YYYY"))}
            </Button>
          )}
        </Group>
      )}

      {!externalAgenda && <Stack id={agendaId} gap="sm" className={styles.agenda} tabIndex={-1}>
        <Group gap="xs" aria-live="polite">
          <Text component="h3" fw={700} className={styles.agendaTitle}>{dateFormatter.format(selectedDate.toDate())}</Text>
          <Text size="sm" c="dimmed">{t.eventCount(selectedEvents.length)}</Text>
        </Group>
        {selectedEvents.length === 0 && hasMonthEvents && <Text size="sm" c="dimmed">{t.emptyDay}</Text>}
        {selectedEvents.map((event) => (
          <Paper key={event.id} p="sm" radius="md" withBorder className={styles.agendaCard}>
            <Group justify="space-between" gap="xs">
              <Stack gap={2} className={styles.taskInfo}>
                {event.href ? <Text component={Link} href={event.href} size="sm" fw={700}>{event.title}</Text> : <Text size="sm" fw={700}>{event.title}</Text>}
                <Text size="xs" c="dimmed">{event.description}</Text>
                {renderDetails?.(event)}
              </Stack>
              <Group gap="xs" wrap="wrap">
                <Badge variant="light" color={statusColors[event.status] ?? "gray"}>{event.status}</Badge>
                {renderActions?.(event)}
              </Group>
            </Group>
          </Paper>
        ))}
      </Stack>}
    </Stack>
  );
}
