"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Pagination , UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconAlertTriangle, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function LateFeesPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [unitFilter, setUnitFilter] = useState<string | null>(null);
  const [residentFilter, setResidentFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [search, setSearch] = useState("");
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();

  const crud = useCrud("late-fees");
  const mockData = crud.rows;

  const unitNumbers = Array.from(new Set(mockData.map(e => e.unit)));
  const residentNames = Array.from(new Set(mockData.map(e => e.resident)));

  const filteredData = mockData.filter(item => {
    if (!dateRange.matches(item.date)) return false;
    const matchesUnit = !unitFilter || item.unit === unitFilter;
    const matchesResident = !residentFilter || item.resident === residentFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesUnit && matchesResident && matchesStatus && matchesResourceSearch(item, search, ["code","unit","resident","status"]);
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    const aValue = a[key as keyof typeof a];
    const bValue = b[key as keyof typeof b];
    if (aValue < bValue) return direction === 'asc' ? -1 : 1;
    if (aValue > bValue) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const t = {
    en: {
      title: "Late Fees / Penalties",
      subtitle: "Manage and track late payment fees and penalties.",
      comingSoon: "Late fee management is coming soon.",
    },
    mm: {
      title: "နောက်ကျကြေးများ",
      subtitle: "နောက်ကျပေးချေမှုကြေးများနှင့် ဒဏ်ကြေးများကို စီမံခန့်ခွဲခြင်းနှင့် ခြေရာခံခြင်း။",
      comingSoon: "နောက်ကျကြေးစီမံခန့်ခွဲမှုအား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#b0163f">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">
          Add New
        </Button>
      </Group>

      
      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", ["unit", "resident"], "amount", "originalInvoice", "daysLate", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setSearch("");
            setUnitFilter(null);
            setResidentFilter(null);
            setStatusFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>Unit</Text>}
              placeholder="Select Unit"
              data={unitNumbers}
              size="sm"
              radius="md"
              clearable
              searchable
              value={unitFilter}
              onChange={(value) => { setUnitFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Resident</Text>}
              placeholder="Select Resident"
              data={residentNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={residentFilter}
              onChange={(value) => { setResidentFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={["Paid", "Unpaid", "Waived"]}
              size="sm"
              radius="md"
              clearable
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Fee ID</span>
                    <Center>
                      {sortConfig?.key === 'code' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('unit')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Unit & Resident</span>
                    <Center>
                      {sortConfig?.key === 'unit' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('resident')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Amount</span>
                    <Center>
                      {sortConfig?.key === 'resident' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('amount')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Original Invoice</span>
                    <Center>
                      {sortConfig?.key === 'amount' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Days Late</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Status</Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(item.id)} /></Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700}>{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="red" radius="md">
                      <IconAlertTriangle size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={500}>{item.unit}</Text>
                      <Text size="xs" c="dimmed">{item.resident}</Text>
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700} c="red.7">{item.amount}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{item.originalInvoice}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{item.daysLate} Days</Text>
                </Table.Td>
                <Table.Td>
                  <ListStatusBadge status={item.status} />
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon component={Link} href={`/dashboard/billing/late-fees/${item.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
                    <ActionIcon variant="subtle" color="blue" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {filteredData.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, filteredData.length)} of {filteredData.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(filteredData.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
