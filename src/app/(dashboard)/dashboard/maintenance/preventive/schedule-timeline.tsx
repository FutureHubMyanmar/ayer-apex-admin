"use client";

import { useMemo } from "react";

import type { ReactNode } from "react";
import Link from "next/link";
import { ActionIcon, Button, Group, Stack, Table, Text, ThemeIcon, UnstyledButton } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconTool } from "@tabler/icons-react";
import "dayjs/locale/my";
import type { ResourceRow } from "@/lib/client/use-resource";
import { APP_TIME_ZONE, appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import styles from "@/components/dashboard/schedule.module.css";

type TimelineLabels = Record<"title" | "date" | "previous" | "next" | "today" | "equipment" | "empty", string> & {
  jump: (date: string) => string;
};

type EquipmentRow = {
  equipment: string;
  location: string;
  days: Map<string, ResourceRow[]>;
};

const dateKey = (date: ReturnType<typeof appDayjs>) => date.format("YYYY-MM-DD");

export function ScheduleTimeline({ tasks, today, selectedDay, onSelectDay, locale, labels, statusColors, taskHref, renderActions }: {
  tasks: ResourceRow[];
  today: string;
  selectedDay: string;
  onSelectDay: (date: string) => void;
  locale: string;
  labels: TimelineLabels;
  statusColors: Record<string, string>;
  taskHref: (task: ResourceRow) => string;
  renderActions: (task: ResourceRow) => ReactNode;
}) {
  const selectedDate = appDayjs(selectedDay);
  const weekStart = selectedDate.startOf("day").subtract((selectedDate.day() + 6) % 7, "day");
  const weekEnd = weekStart.add(6, "day");
  const startKey = dateKey(weekStart);
  const endKey = dateKey(weekEnd);
  const weekdays = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: APP_TIME_ZONE }), [locale]);
  const dayLabels = useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: APP_TIME_ZONE }), [locale]);
  const dates = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: APP_TIME_ZONE }), [locale]);
  const weekLabel = dates.formatRange(weekStart.toDate(), weekEnd.toDate());
  const columns = Array.from({ length: 7 }, (_, index) => {
    const date = weekStart.add(index, "day");
    return { key: dateKey(date), date: date.toDate() };
  });

  const equipmentRows = new Map<string, EquipmentRow>();
  let nextMatchingDay: string | undefined;
  let previousMatchingDay: string | undefined;
  // Next Due is serialized as a YYYY-MM-DD date in Myanmar time.
  for (const task of tasks) {
    const due = task.nextDue;
    if (due < startKey) {
      if (!previousMatchingDay || due > previousMatchingDay) previousMatchingDay = due;
      continue;
    }
    if (due > endKey) {
      if (!nextMatchingDay || due < nextMatchingDay) nextMatchingDay = due;
      continue;
    }

    const key = JSON.stringify([task.equipment, task.location]);
    const row = equipmentRows.get(key) ?? { equipment: task.equipment, location: task.location, days: new Map<string, ResourceRow[]>() };
    const dayTasks = row.days.get(due) ?? [];
    dayTasks.push(task);
    row.days.set(due, dayTasks);
    equipmentRows.set(key, row);
  }

  const rows = [...equipmentRows].sort(([, a], [, b]) => (
    a.equipment.localeCompare(b.equipment, locale) || a.location.localeCompare(b.location, locale)
  ));
  const otherDay = nextMatchingDay ?? previousMatchingDay;

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="xs" className={styles.periodToolbar}>
        <Group gap={4} wrap="nowrap">
          <ActionIcon variant="default" radius="md" size="input-sm" aria-label={labels.previous} onClick={() => onSelectDay(dateKey(selectedDate.subtract(1, "week")))}>
            <IconChevronLeft size={18} />
          </ActionIcon>
          <DatePickerInput
            aria-label={labels.date} placeholder={labels.date}
            radius="md"
            value={toPickerDate(selectedDay)}
            onChange={(value) => { if (value) onSelectDay(dateKey(appDayjs(fromPickerDate(value)))); }}
            valueFormatter={() => weekLabel}
            locale={locale}
            leftSection={<IconCalendar size={16} aria-hidden="true" />}
            leftSectionPointerEvents="none"
            w={{ base: 176, sm: 208 }}
          />
          <ActionIcon variant="default" radius="md" size="input-sm" aria-label={labels.next} onClick={() => onSelectDay(dateKey(selectedDate.add(1, "week")))}>
            <IconChevronRight size={18} />
          </ActionIcon>
        </Group>
        <Button variant="light" radius="md" size="sm" px={{ base: "xs", xs: "sm" }} onClick={() => onSelectDay(today)}>{labels.today}</Button>
      </Group>

      <div className={styles.timelineScroll} role="region" aria-label={labels.title} tabIndex={0}>
        <Table data-timeline="" layout="fixed" withColumnBorders className={styles.timeline}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th scope="col" className={styles.timelineResource}>{labels.equipment}</Table.Th>
              {columns.map(({ key, date }) => (
                <Table.Th key={key} scope="col" className={styles.timelineDate} data-selected={key === selectedDay || undefined}>
                  <UnstyledButton className={styles.timelineDateButton} aria-label={dates.format(date)} aria-current={key === today ? "date" : undefined} aria-pressed={key === selectedDay} onClick={() => onSelectDay(key)}>
                    <Text component="span" size="xs" c="dimmed">{weekdays.format(date)}</Text>
                    <Text component="span" size="sm" fw={700}>{dayLabels.format(date)}</Text>
                  </UnstyledButton>
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map(([key, row]) => (
              <Table.Tr key={key}>
                <Table.Th scope="row" className={styles.timelineResource}>
                  <Group gap="xs" wrap="nowrap">
                    <ThemeIcon color="blue" variant="light" size="lg" radius="md" visibleFrom="sm"><IconTool size={17} aria-hidden="true" /></ThemeIcon>
                    <Stack gap={2} className={styles.timelineResourceText}>
                      <Text size="sm" fw={700}>{row.equipment}</Text>
                      <Text size="xs" c="dimmed">{row.location}</Text>
                    </Stack>
                  </Group>
                </Table.Th>
                {columns.map(({ key }) => (
                  <Table.Td key={key} className={styles.timelineCell} data-selected={key === selectedDay || undefined}>
                    {(row.days.get(key) ?? []).map((task) => {
                      const color = statusColors[task.status] ?? "gray";
                      return (
                        <div key={task.id} className={styles.timelineTask} style={{
                          backgroundColor: `var(--mantine-color-${color}-light)`,
                          borderInlineStartColor: `var(--mantine-color-${color}-filled)`,
                        }}>
                          <UnstyledButton component={Link} href={taskHref(task)} prefetch={false} className={styles.timelineLink} title={[task.code, task.equipment, task.frequency, task.status].filter(Boolean).join(" · ")}>
                            {task.code && <Text component="span" size="xs" fw={700} className={styles.timelineCode}>{task.code}</Text>}
                            <Text component="span" size="xs">{task.status}</Text>
                          </UnstyledButton>
                          {renderActions(task)}
                        </div>
                      );
                    })}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </div>

      {rows.length === 0 && (
        <Group justify="space-between" gap="xs" className={styles.emptyState}>
          <Text size="sm" c="dimmed">{labels.empty}</Text>
          {otherDay && (
            <Button variant="light" size="xs" onClick={() => onSelectDay(otherDay)}>
              {labels.jump(dates.format(appDayjs(otherDay).toDate()))}
            </Button>
          )}
        </Group>
      )}
    </Stack>
  );
}
