"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectAll, ExportSelectRow, ExportSelectionProvider } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListExportButtons } from "@/components/crud/list-export-buttons";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { appISOString } from "@/lib/date-time";

import { useCrud } from "@/components/crud/use-crud";
import Link from "next/link";
import { useResourceMutations } from "@/lib/client/use-resource";
import { useState } from "react";
import { Title, Paper, Table, Group, Button, Badge, Stack, Text, Avatar, TextInput, ActionIcon, Pagination, UnstyledButton, Center, Select, Collapse, Box, SimpleGrid } from "@mantine/core";
import {  IconUserPlus, IconSearch, IconEye, IconTrash, IconClock, IconUserCheck, IconUserMinus , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Visitor Log",
    subtitle: "Monitor and manage visitor access to the property.",
    addBtn: "Register Visitor",
    searchPlaceholder: "Search visitors by name, unit or purpose...",
    unitPrefix: "Unit",
    table: {
      name: "Visitor Name",
      unit: "Unit",
      purpose: "Purpose",
      checkIn: "Check In",
      status: "Status",
      actions: "Actions",
    },
    purposes: {
      Delivery: "Delivery",
      Guest: "Guest",
      Maintenance: "Maintenance",
    },
    statuses: {
      "Checked In": "Checked In",
      "Checked Out": "Checked Out",
    },
    actions: {
      checkOut: "Check Out",
      reEntry: "Re-entry",
    },
  },
  mm: {
    title: "ဧည့်သည်မှတ်တမ်း",
    subtitle: "အိမ်ခြံမြေအတွင်း ဧည့်သည်များ ဝင်ထွက်သွားလာမှုကို စောင့်ကြည့်စီမံပါ။",
    addBtn: "ဧည့်သည်စာရင်းသွင်းရန်",
    searchPlaceholder: "အမည်၊ အခန်းနံပါတ် သို့မဟုတ် အကြောင်းအရာဖြင့် ရှာဖွေရန်...",
    unitPrefix: "အခန်း",
    table: {
      name: "ဧည့်သည်အမည်",
      unit: "အခန်း",
      purpose: "လာရောက်သည့်အကြောင်းအရာ",
      checkIn: "ဝင်ရောက်သည့်အချိန်",
      status: "အခြေအနေ",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    purposes: {
      Delivery: "ပစ္စည်းပို့ဆောင်မှု",
      Guest: "ဧည့်သည်",
      Maintenance: "ပြုပြင်ထိန်းသိမ်းမှု",
    },
    statuses: {
      "Checked In": "ဝင်ရောက်ထား",
      "Checked Out": "ထွက်ခွာပြီး",
    },
    actions: {
      checkOut: "ထွက်ခွာရန်",
      reEntry: "ပြန်လည်ဝင်ရောက်ရန်",
    },
  },
};

export default function VisitorsPage() {
  const crud = useCrud("visitors");
  const visitorMutations = useResourceMutations("visitors");
  const elements = crud.rows;
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [search, setSearch] = useState("");
  const [purposeFilter, setPurposeFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const filteredData = elements.filter(item => {
    if (!dateRange.matches(item.date)) return false;
    const matchesPurpose = !purposeFilter || item.purpose === purposeFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesPurpose && matchesStatus && [item.name, item.unit, item.purpose, item.code].some(value =>
      String(value ?? "").toLowerCase().includes(search.trim().toLowerCase()));
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <Avatar size="sm" radius="xl" color={element.color}>{element.name.charAt(0)}</Avatar>
          <Text size="sm" fw={500}>{element.name}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{t.unitPrefix} {element.unit}</Table.Td>
      <Table.Td>
        <Badge variant="light" color="gray">
          {t.purposes[element.purpose as keyof typeof t.purposes] || element.purpose}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={4}>
          <IconClock size={14} style={{ color: "var(--mantine-color-dimmed)" }} />
          <Text size="sm">{element.checkIn}</Text>
        </Group>
      </Table.Td>
      <Table.Td>
        <ListStatusBadge status={element.status}>{t.statuses[element.status as keyof typeof t.statuses] || element.status}</ListStatusBadge>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/visitors/history/${element.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
          {element.status === "Checked In" ? (
            <Button data-page-action="edit" variant="subtle" size="xs" color="red" leftSection={<IconUserMinus size={14} />}
              onClick={() => visitorMutations.update.mutate({ id: element.id, values: { status: "Checked Out", checkOut: appISOString(new Date()) } })}>
              {t.actions.checkOut}
            </Button>
          ) : (
            <Button data-page-action="edit" variant="subtle" size="xs" color="blue" leftSection={<IconUserCheck size={14} />}
              onClick={() => {
                const r = element._raw;
                visitorMutations.create.mutate({ name: r.name, phone: r.phone, unitId: r.unitId, type: r.type, purpose: r.purpose, checkIn: appISOString(new Date()), status: "Checked In" });
              }}>
              {t.actions.reEntry}
            </Button>
          )}
          <ActionIcon data-page-action="delete" data-action-resource="visitors" variant="subtle" color="red" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb title={t.title} />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button data-page-action="create" data-action-resource="visitors" onClick={() => crud.openCreate()} leftSection={<IconUserPlus size={16} />} color="apex">{t.addBtn}</Button>
      </Group>

      <ExportSelectionProvider><Paper p="md" radius="md" withBorder shadow="sm">
                <Group justify="space-between" mb="xs">
          <TextInput
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={event => { setSearch(event.currentTarget.value); setPage(1); }}
            leftSection={<IconSearch size={16} />}
            size="md"
            radius="md"
            w={{ base: "100%", sm: 300 }}
          />
          <ListExportButtons title={t.title} source={{ rows: sortedData, columns: ["name", "unit", "purpose", "date", "checkIn", "status"] }} />
          <ActionIcon aria-label="Filters" aria-expanded={showFilters}
            variant={showFilters ? "filled" : "outline"} 
            color={showFilters ? "var(--ayer-accent)" : "gray"} 
            size="lg" 
            radius="md"
            style={{ border: '1px solid #dee2e6' }}
            onClick={() => setShowFilters(!showFilters)}
          >
            <IconFilter size={18} stroke={1.5} />
          </ActionIcon>
        </Group>

        <Collapse in={showFilters}>
          <ListFilterPanel mt="md" mb="md"
            onReset={() => {
              dateRange.reset();
              setSearch("");
              setPurposeFilter(null);
              setStatusFilter(null);
              setPage(1);
            }}
          >
            <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
              <Select
                label={<Text fw={600} size="sm" mb={5}>Purpose</Text>}
                placeholder="Purpose"
                data={Array.from(new Set(elements.map(row => row.purpose).filter(Boolean)))}
                size="md"
                radius="md"
                clearable
                value={purposeFilter}
                onChange={(value) => { setPurposeFilter(value); setPage(1); }}
              />
              <Select
                label={<Text fw={600} size="sm" mb={5}>Status</Text>}
                placeholder="Status"
                data={Array.from(new Set(elements.map(row => row.status).filter(Boolean)))}
                size="md"
                radius="md"
                clearable
                value={statusFilter}
                onChange={(value) => { setStatusFilter(value); setPage(1); }}
              />
              <ListDateFields range={dateRange} />
            </SimpleGrid>
          </ListFilterPanel>
        </Collapse>

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.name}</span>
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
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('name')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.unit}</span>
                    <Center>
                      {sortConfig?.key === 'name' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('unit')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.purpose}</span>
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
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('purpose')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.checkIn}</span>
                    <Center>
                      {sortConfig?.key === 'purpose' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">{t.table.status}</Table.Th>
              <Table.Th data-actions-column c="white" ta="right">{t.table.actions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.ceil(rows.length / itemsPerPage)} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
      </Paper></ExportSelectionProvider>
    </Stack>
  );
}
