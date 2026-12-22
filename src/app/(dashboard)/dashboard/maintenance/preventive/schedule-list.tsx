"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import type { ReactNode } from "react";
import { Badge, Group, Pagination, Stack, Table, Text, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconSelector } from "@tabler/icons-react";
import type { ResourceRow } from "@/lib/client/use-resource";
import styles from "@/components/dashboard/schedule.module.css";

export type ScheduleSort = { key: SortKey; direction: "asc" | "desc" } | null;
type SortKey = "code" | "equipment" | "frequency" | "nextDue";
type Labels = Record<SortKey | "status" | "actions" | "empty", string> & {
  showing: (first: number, last: number, total: number) => string;
};

const COLUMNS: SortKey[] = ["code", "equipment", "frequency", "nextDue"];
const PAGE_SIZE = DEFAULT_PAGE_SIZE;

export function ScheduleList({ tasks, total, sort, setSort, page, onPageChange, labels, statusColors, renderActions }: {
  tasks: ResourceRow[];
  total: number;
  sort: ScheduleSort;
  setSort: (sort: ScheduleSort) => void;
  page: number;
  onPageChange: (page: number) => void;
  labels: Labels;
  statusColors: Record<string, string>;
  renderActions: (task: ResourceRow) => ReactNode;
}) {
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const activePage = Math.min(page, Math.max(pageCount, 1));
  const first = (activePage - 1) * PAGE_SIZE;

  const sortBy = (key: SortKey) => {
    setSort({ key, direction: sort?.key === key && sort.direction === "asc" ? "desc" : "asc" });
    onPageChange(1);
  };

  if (total === 0) return <Text c="dimmed" size="sm" ta="center" className={styles.emptyState}>{labels.empty}</Text>;

  return (
    <Stack gap="md">
      <Table.ScrollContainer minWidth={760} className={styles.listFrame}>
        <Table verticalSpacing="md" highlightOnHover className={styles.scheduleList}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={tasks.map(record => String(record.id))} /></Table.Th>
              {COLUMNS.map((key) => {
                const direction = sort?.key === key ? sort.direction : undefined;
                const SortIcon = direction === "asc" ? IconChevronUp : direction === "desc" ? IconChevronDown : IconSelector;
                return (
                  <Table.Th key={key} scope="col" aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}>
                    <UnstyledButton w="100%" c="inherit" fw={700} onClick={() => sortBy(key)}>
                      <Group gap="xs" justify="space-between" wrap="nowrap">
                        {labels[key]}
                        <SortIcon size={14} aria-hidden="true" />
                      </Group>
                    </UnstyledButton>
                  </Table.Th>
                );
              })}
              <Table.Th scope="col">{labels.status}</Table.Th>
              <Table.Th data-actions-column scope="col" ta="right">{labels.actions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {tasks.map((task) => (
              <Table.Tr key={task.id}>
                <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(task.id)} /></Table.Td>
                <Table.Td fw={700} className={styles.rowCode}>{task.code}</Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500}>{task.equipment}</Text>
                  <Text size="xs" c="dimmed">{task.location}</Text>
                </Table.Td>
                <Table.Td>{task.frequency}</Table.Td>
                <Table.Td fw={task.status === "Overdue" ? 700 : undefined} c={task.status === "Overdue" ? "red" : undefined}>{task.nextDue}</Table.Td>
                <Table.Td><Badge variant="light" color={statusColors[task.status] ?? "gray"}>{task.status}</Badge></Table.Td>
                <Table.Td>{renderActions(task)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Group justify="space-between">
        <Text size="sm" c="dimmed">{labels.showing(first + 1, Math.min(first + PAGE_SIZE, total), total)}</Text>
        {pageCount > 1 && <Pagination total={pageCount} value={activePage} onChange={onPageChange} />}
      </Group>
    </Stack>
  );
}
