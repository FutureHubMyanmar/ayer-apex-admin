"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListSummary } from "@/components/crud/resource-list-summary";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import type { ResourceRow } from "@/lib/client/use-resource";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { usePropertyPage } from "@/lib/client/property-page";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, TextInput, Stack, Text, ThemeIcon, ActionIcon, Badge, Select , Pagination , UnstyledButton, Center, Collapse, Box, SimpleGrid } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconEdit, IconTrash, IconLayersIntersect , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";


const translations = {
  en: {
    title: "Floors",
    subtitle: "Manage and monitor individual floors across all buildings.",
    addBtn: "Create Floor",
    searchPlaceholder: "Search floors...",
    filterBuilding: "All Buildings",
    thFloor: "Floor Name",
    thBuilding: "Building",
    thUnits: "Total Units",
    thType: "Floor Type",
    thActions: "Actions",
    types: {
      "Residential": "Residential",
      "Premium": "Premium",
      "Commercial": "Commercial"
    }
  },
  mm: {
    title: "အလွှာများ",
    subtitle: "အဆောက်အဦးအားလုံးရှိ တစ်ခုချင်းစီသောအလွှာများကို စီမံခန့်ခွဲပြီး စောင့်ကြည့်ပါ။",
    addBtn: "အလွှာအသစ်ထည့်ရန်",
    searchPlaceholder: "အလွှာများ ရှာဖွေရန်...",
    filterBuilding: "အဆောက်အဦးအားလုံး",
    thFloor: "အလွှာအမည်",
    thBuilding: "အဆောက်အဦး",
    thUnits: "စုစုပေါင်းယူနစ်",
    thType: "အလွှာအမျိုးအစား",
    thActions: "လုပ်ဆောင်ချက်များ",
    types: {
      "Residential": "နေထိုင်ရန်",
      "Premium": "ပရီမီယံ",
      "Commercial": "စီးပွားရေး"
    }
  }
};

export default function FloorsPage() {
  const [search, setSearch] = useState("");
  const crud = useCrud("floors", undefined, false);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [buildingFilter, setBuildingFilter] = useState<string | null>(null);
  const [floorNameFilter, setFloorNameFilter] = useState<string | null>(null);
  const [floorTypeFilter, setFloorTypeFilter] = useState<string | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [itemsPerPage, setItemsPerPage] = useState<number>(DEFAULT_PAGE_SIZE);
  const list = usePropertyPage("floors", activePage, search, sortConfig, dateRange, {
    building: buildingFilter, floor: floorNameFilter, type: floorTypeFilter,
  }, itemsPerPage);
  const buildingNames = list.options.building ?? [];
  const floorNames = list.options.floor ?? [];
  const floorTypes = list.options.type ?? [];



  const { lang, mounted } = useTranslation();
  const t = translations[lang as keyof typeof translations] || translations.en;

  

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "floor", label: t.thFloor, sortKey: "floor", render: (element) => <>
        <Group gap="sm">
          <ThemeIcon size="md" variant="light" color={element.color} radius="md">
            <IconLayersIntersect size={18} />
          </ThemeIcon>
          <Stack gap={0}>
            <Text size="sm" fw={700}>{element.floor}</Text>
            <Text size="xs" c="dimmed">{element.code}</Text>
          </Stack>
        </Group>
      </> },
    { key: "building", label: t.thBuilding, sortKey: "building", render: (element) => <>
        <Text size="sm" fw={500}>{element.building}</Text>
      </> },
    { key: "units", label: t.thUnits, sortKey: "units", render: (element) => <>
        <Text size="sm" fw={500}>{element.units}</Text>
      </> },
    { key: "type", label: t.thType, sortKey: "type", render: (element) => <>
        <Badge variant="light" color={element.color} fw={700}>
          {t.types[element.type as keyof typeof t.types] || element.type}
        </Badge>
      </> },
    { key: "actions", label: t.thActions, align: "right", render: (element) => <>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/floors/${element.id}`} aria-label="View details" variant="light" color="apex"><IconEye size={16} /></ActionIcon>
          <ActionIcon data-page-action="edit" data-action-resource="floors" aria-label="Edit" variant="light" color="yellow" onClick={() => list.edit(element, crud.openEdit)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon data-page-action="delete" data-action-resource="floors" aria-label="Delete" variant="light" color="red" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </> },
  ];

  return (
    <Stack gap={24}>
      {crud.modal}
      <Stack gap={16}>
      <PageHeading title={t.title} subtitle={t.subtitle}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />}
        action={<Button data-page-action="create" component={Link} href="/dashboard/floors/create" leftSection={<IconPlus size={16} />} color="apex" radius="md">{t.addBtn}</Button>} />

      <ResourceListSummary resource="floors" rows={list.rows} stats={list.stats} loading={list.isLoading} error={list.error} statuses={["Active", "Empty"]} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: list.exportRows, columns: [null, ["floor", "code"], "building", "units", "type"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setBuildingFilter(null);
            setFloorNameFilter(null);
            setFloorTypeFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thBuilding}</Text>}
              placeholder="Select Building"
              data={buildingNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={buildingFilter}
              onChange={(value) => { setBuildingFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thFloor}</Text>}
              placeholder="Select Floor"
              data={floorNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={floorNameFilter}
              onChange={(value) => { setFloorNameFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thType}</Text>}
              placeholder="Select Type"
              data={floorTypes}
              size="sm"
              radius="md"
              clearable
              value={floorTypeFilter}
              onChange={(value) => { setFloorTypeFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <ResponsiveDataTable label={t.title}
          rows={list.rows}
          columns={columns} rowKey={(row) => row.id} sort={sortConfig} onSort={handleSort} serialNumber={{ label: "No." }}
          message={list.isLoading ? "Loading records..." : list.error ? "Records could not be loaded." : list.total === 0 ? "No records found." : undefined}
          loading={list.isLoading}
          pagination={{ onPageSizeChange: size => { setItemsPerPage(size); setPage(1); }, page: activePage, totalPages: Math.ceil(list.total / itemsPerPage), onChange: setPage, label: "Pages", previousLabel: "Previous page", nextLabel: "Next page", pageLabel: (page) => `Page ${page}`, pageSize: itemsPerPage }}
          footer={<Text size="sm" c="dimmed">Showing {list.total === 0 ? 0 : ((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, list.total)} of {list.total} entries</Text>}
        />
      </ResourceListPanel>
    </Stack>
  );
}
