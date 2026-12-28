"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { useListFilters } from "@/components/crud/use-list-filters";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, TextInput, Badge, Stack, ActionIcon, Text, ThemeIcon , Pagination , UnstyledButton, Center } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconEdit, IconTrash, IconCar , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Parking Management",
    subtitle: "Manage and assign parking slots for residents and visitors.",
    addBtn: "Assign Slot",
    searchPlaceholder: "Search slots by ID, unit or resident...",
    table: {
      slotId: "Slot ID",
      unit: "Unit",
      resident: "Resident",
      type: "Type",
      status: "Status",
      actions: "Actions",
    },
    types: {
      Resident: "Resident",
      Visitor: "Visitor",
    },
    statuses: {
      Occupied: "Occupied",
      Available: "Available",
    },
  },
  mm: {
    title: "ယာဉ်ရပ်နားမှုစီမံခန့်ခွဲမှု",
    subtitle: "နေထိုင်သူများနှင့် ဧည့်သည်များအတွက် ယာဉ်ရပ်နားရန်နေရာများကို စီမံခန့်ခွဲပြီး သတ်မှတ်ပေးပါ။",
    addBtn: "နေရာသတ်မှတ်ရန်",
    searchPlaceholder: "နေရာနံပါတ်၊ အခန်း သို့မဟုတ် နေထိုင်သူဖြင့် ရှာဖွေရန်...",
    table: {
      slotId: "နေရာနံပါတ်",
      unit: "အခန်း",
      resident: "နေထိုင်သူ",
      type: "အမျိုးအစား",
      status: "အခြေအနေ",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    types: {
      Resident: "နေထိုင်သူ",
      Visitor: "ဧည့်သည်",
    },
    statuses: {
      Occupied: "အသုံးပြုဆဲ",
      Available: "အားလပ်နေ",
    },
  },
};

export default function ParkingPage() {
  const crud = useCrud("parking-slots");
  const elements = crud.rows;
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filters = useListFilters(elements, {"unit": "Unit", "type": "Type", "status": "Status"}, () => setPage(1), () => setSearch(""));
  const sortedData = elements.filter((row) => filters.matches(row) && matchesResourceSearch(row, search, ["code", "unit", "resident", "type", "status"])).sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const [activePage, setPage] = useState(1);
  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="sm" variant="light" color={element.color}>
            <IconCar size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500}>{element.code}</Text>
        </Group>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>{element.unit}</Table.Td>
      <Table.Td>
        <Text size="sm" c={element.resident === "-" ? "dimmed" : "inherit"}>
          {element.resident}
        </Text>
      </Table.Td>
      <Table.Td>
        <Badge variant="light" color={element.type === "Resident" ? "blue" : "teal"}>
          {t.types[element.type as keyof typeof t.types] || element.type}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Badge variant="dot" color={element.status === "Occupied" ? "blue" : "green"}>
          {t.statuses[element.status as keyof typeof t.statuses] || element.status}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon variant="subtle" color="gray" onClick={() => crud.openView(element)} title="View">
            <IconEye size={16} />
          </ActionIcon>
          <ActionIcon data-page-action="edit" data-action-resource="parking-slots" variant="subtle" color="blue" onClick={() => crud.openEdit(element)}>
            <IconEdit size={16} />
          </ActionIcon>
          <ActionIcon data-page-action="delete" data-action-resource="parking-slots" variant="subtle" color="red" onClick={() => crud.confirmDelete(element)}>
            <IconTrash size={16} />
          </ActionIcon>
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
        <Button data-page-action="create" data-action-resource="parking-slots" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex">{t.addBtn}</Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", "unit", "resident", "type", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        {filters.panel}
        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.slotId}</span>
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
                <UnstyledButton onClick={() => handleSort('unit')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.unit}</span>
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
                <UnstyledButton onClick={() => handleSort('resident')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.resident}</span>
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
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('type')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.type}</span>
                    <Center>
                      {sortConfig?.key === 'type' ? (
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
            Showing {rows.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(rows.length / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
