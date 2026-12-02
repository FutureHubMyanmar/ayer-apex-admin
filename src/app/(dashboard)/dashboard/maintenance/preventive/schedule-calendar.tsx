"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ActionIcon, Badge, Box, Button, Group, Paper, Stack, Table, Text, UnstyledButton } from "@mantine/core";
import { MonthPickerInput } from "@mantine/dates";
import { IconCalendar, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import "dayjs/locale/my";
import type { ResourceRow } from "@/lib/client/use-resource";
import { APP_TIME_ZONE, appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "./schedule.module.css";

type CalendarLabels = Record<"calendar" | "today" | "month" | "previousMonth" | "nextMonth" | "emptyDay" | "emptyMonth", string> & {
  taskCount: (count: number) => string;
  more: (count: number) => string;
  jump: (month: string) => string;
};

const TASKS_PER_CELL = 2;
const dateKey = (date: ReturnType<typeof appDayjs>) => date.format("YYYY-MM-DD");

export function ScheduleCalendar({ tasks, today, selectedDay, onSelectDay, locale, labels: t, statusColors, taskHref, renderActions }: {
  tasks: ResourceRow[];
  today: string;
  selectedDay: string;
  onSelectDay: (date: string) => void;
  locale: string;
  labels: CalendarLabels;
  statusColors: Record<string, string>;
  taskHref: (task: ResourceRow) => string;
  renderActions: (task: ResourceRow) => ReactNode;
}) {
  const selectedDate = appDayjs(selectedDay);
  const month = selectedDate.startOf("month");
  const monthKey = month.format("YYYY-MM");
  const leadingDays = (month.day() + 6) % 7;
  const firstWeekday = month.subtract(leadingDays, "day");
  const weekCount = Math.ceil((leadingDays + month.daysInMonth()) / 7);
  const weekdayFormatter = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: APP_TIME_ZONE });
  const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: APP_TIME_ZONE });

  // The resource already serializes Next Due as a Myanmar calendar date.
  const byDay = new Map<string, ResourceRow[]>();
  for (const task of tasks) {
    const sameDay = byDay.get(task.nextDue) ?? [];
    sameDay.push(task);
    byDay.set(task.nextDue, sameDay);
  }

  const taskDays = Array.from(byDay.keys()).sort();
  const hasMonthTasks = taskDays.some((day) => day.startsWith(monthKey));
  const otherTaskDay = taskDays.find((day) => day.slice(0, 7) > monthKey) ?? taskDays.at(-1);
  const selectedTasks = byDay.get(selectedDay) ?? [];

  const showMonth = (date: ReturnType<typeof appDayjs>) => {
    const key = date.format("YYYY-MM");
    onSelectDay(taskDays.find((day) => day.startsWith(key)) ?? dateKey(date.startOf("month")));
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
        <Button variant="light" radius="md" size="sm" px={{ base: "xs", xs: "sm" }} onClick={() => onSelectDay(today)}>{t.today}</Button>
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
          <Table.Tbody>
            {Array.from({ length: weekCount }, (_, week) => (
              <Table.Tr key={week}>
                {Array.from({ length: 7 }, (_, column) => {
                  const date = firstWeekday.add(week * 7 + column, "day");
                  const key = dateKey(date);
                  if (!date.isSame(month, "month")) return <Table.Td key={key} className={styles.outsideDay} />;
                  const tasks = byDay.get(key) ?? [];
                  return (
                    <Table.Td key={key} className={styles.day} data-selected={selectedDay === key || undefined}>
                      <UnstyledButton
                        className={styles.dayButton}
                        onClick={() => onSelectDay(key)}
                        aria-current={key === today ? "date" : undefined}
                        aria-pressed={selectedDay === key}
                        aria-label={`${dateFormatter.format(date.toDate())}, ${t.taskCount(tasks.length)}`}
                      >
                        <span className={styles.dayNumber}>{date.date()}</span>
                        {tasks.length > 0 && <span className={styles.dayCount}>{tasks.length}</span>}
                      </UnstyledButton>
                      <div className={styles.events}>
                        {tasks.slice(0, TASKS_PER_CELL).map((task) => {
                          const color = statusColors[task.status] ?? "gray";
                          return (
                            <UnstyledButton
                              key={task.id}
                              component={Link}
                              href={taskHref(task)}
                              prefetch={false}
                              className={styles.event}
                              title={`${task.equipment} · ${task.location} · ${task.status}`}
                              style={{
                                backgroundColor: `var(--mantine-color-${color}-light)`,
                                borderInlineStartColor: `var(--mantine-color-${color}-filled)`,
                              }}
                            >
                              {task.equipment}
                            </UnstyledButton>
                          );
                        })}
                        {tasks.length > TASKS_PER_CELL && (
                          <UnstyledButton component="a" href="#preventive-day-tasks" className={styles.more} onClick={() => onSelectDay(key)}>
                            {t.more(tasks.length - TASKS_PER_CELL)}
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

      {!hasMonthTasks && (
        <Group justify="space-between" gap="xs" className={styles.emptyState}>
          <Text size="sm" c="dimmed">{t.emptyMonth}</Text>
          {otherTaskDay && (
            <Button variant="light" size="xs" onClick={() => onSelectDay(otherTaskDay)}>
              {t.jump(appDayjs(otherTaskDay).locale(locale).format("MMMM YYYY"))}
            </Button>
          )}
        </Group>
      )}

      <Stack id="preventive-day-tasks" gap="sm" className={styles.agenda} tabIndex={-1}>
        <Group gap="xs" aria-live="polite">
          <Text component="h3" fw={700} className={styles.agendaTitle}>{dateFormatter.format(selectedDate.toDate())}</Text>
          <Text size="sm" c="dimmed">{t.taskCount(selectedTasks.length)}</Text>
        </Group>
        {selectedTasks.length === 0 && hasMonthTasks && <Text size="sm" c="dimmed">{t.emptyDay}</Text>}
        {selectedTasks.map((task) => (
          <Paper key={task.id} p="sm" radius="md" withBorder className={styles.agendaCard}>
            <Group justify="space-between" gap="xs">
              <Stack gap={2} className={styles.taskInfo}>
                <Text component={Link} href={taskHref(task)} size="sm" fw={700}>{task.equipment}</Text>
                <Text size="xs" c="dimmed">{[task.code, task.location, task.frequency].filter(Boolean).join(" · ")}</Text>
              </Stack>
              <Group gap="xs" wrap="wrap">
                <Badge variant="light" color={statusColors[task.status] ?? "gray"}>{task.status}</Badge>
                {renderActions(task)}
              </Group>
            </Group>
          </Paper>
        ))}
      </Stack>
    </Stack>
  );
}
