"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListSummary } from "@/components/crud/resource-list-summary";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { usePropertyPage } from "@/lib/client/property-page";
import { useCrud } from "@/components/crud/use-crud";
import { useEffect, useState } from "react";
import { Title, Paper, Table, Group, Button, TextInput, Stack, ActionIcon, Text, ThemeIcon, Pagination, UnstyledButton, Center, Select, Collapse, Box, SimpleGrid } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconEdit, IconTrash, IconBuildingCommunity , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "./units-list.module.css";


const translations = {
  en: {
    title: "Units Management",
    subtitle: "Manage and monitor all property units and their status.",
    addBtn: "Create Unit",
    searchPlaceholder: "Search units by number, type or resident...",
    thUnitNumber: "Unit Number",
    thFloor: "Floor",
    thType: "Type",
    thStatus: "Status",
    thResident: "Resident",
    thActions: "Actions",
    status: {
      Occupied: "Occupied",
      Available: "Available",
      Maintenance: "Maintenance"
    },
    types: {
      "Studio": "Studio",
      "1 Bedroom": "1 Bedroom",
      "2 Bedroom": "2 Bedroom",
      "Penthouse": "Penthouse"
    }
  },
  mm: {
    title: "ယူနစ်စီမံခန့်ခွဲမှု",
    subtitle: "အိမ်ခြံမြေယူနစ်အားလုံးနှင့် ၎င်းတို့၏ အခြေအနေများကို စီမံခန့်ခွဲပြီး စောင့်ကြည့်ပါ။",
    addBtn: "ယူနစ်အသစ်ထည့်ရန်",
    searchPlaceholder: "ယူနစ်နံပါတ်၊ အမျိုးအစား သို့မဟုတ် နေထိုင်သူဖြင့် ရှာဖွေရန်...",
    thUnitNumber: "ယူနစ်နံပါတ်",
    thFloor: "အလွှာ",
    thType: "အမျိုးအစား",
    thStatus: "အခြေအနေ",
    thResident: "နေထိုင်သူ",
    thActions: "လုပ်ဆောင်ချက်များ",
    status: {
      Occupied: "နေထိုင်သူရှိသည်",
      Available: "အားသည်",
      Maintenance: "ပြုပြင်ထိန်းသိမ်းဆဲ"
    },
    types: {
      "Studio": "စတူဒီယို",
      "1 Bedroom": "အိပ်ခန်း ၁ ခန်း",
      "2 Bedroom": "အိပ်ခန်း ၂ ခန်း",
      "Penthouse": "ပင့်ဟောက်စ်"
    }
  }
};

export default function UnitsPage() {
  const [search, setSearch] = useState("");
  const crud = useCrud("units", undefined, false);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>("All");
  const [unitNumberFilter, setUnitNumberFilter] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [floorFilter, setFloorFilter] = useState<string | null>(null);
  // "View Unit List" on a floor page links here with ?floor=<level>
  useEffect(() => {
    const floor = new URLSearchParams(window.location.search).get("floor");
    if (floor) setFloorFilter(floor);
  }, []);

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
  const list = usePropertyPage("units", activePage, search, sortConfig, dateRange, {
    status: activeTab === "All" ? null : activeTab, id: unitNumberFilter, type: typeFilter, floor: floorFilter,
  }, itemsPerPage);
  const unitNumbers = list.options.id ?? [];
  const unitTypes = list.options.type ?? [];
  const floors = list.options.floor ?? [];



  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  const getCount = (status: string) => {
    if (status === "All") return list.stats?.total ?? 0;
    return list.stats?.counts[status] ?? 0;
  };

  

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.thUnitNumber, sortKey: "code", render: (item) => <Group gap="sm" wrap="nowrap"><ThemeIcon size="sm" variant="light" color={item.color}><IconBuildingCommunity size={16} /></ThemeIcon><Text data-record-code size="sm" fw={600}>{item.code}</Text></Group> },
    { key: "floor", label: t.thFloor, sortKey: "floor", render: (item) => item.floor },
    { key: "type", label: t.thType, sortKey: "type", render: (item) => t.types[item.type as keyof typeof t.types] || item.type },
    { key: "status", label: t.thStatus, sortKey: "status", render: (item) => <ListStatusBadge status={item.status}>{t.status[item.status as keyof typeof t.status] || item.status}</ListStatusBadge> },
    { key: "resident", label: t.thResident, render: (item) => <Text size="sm" c={item.resident === "-" ? "dimmed" : "inherit"}>{item.resident}</Text> },
    { key: "actions", label: t.thActions, align: "right", render: (item) => <Group gap={4} justify="flex-end" wrap="nowrap">
      <ActionIcon component={Link} href={`/dashboard/units/${item.id}`} aria-label="View details" variant="light" color="apex"><IconEye size={16} /></ActionIcon>
      <ActionIcon data-page-action="edit" data-action-resource="units" aria-label="Edit" variant="light" color="yellow" onClick={() => list.edit(item, crud.openEdit)}><IconEdit size={16} /></ActionIcon>
      <ActionIcon data-page-action="delete" data-action-resource="units" aria-label="Delete" variant="light" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
    </Group> },
  ];

  return (
    <Stack gap={24} className={styles.page}>
      {crud.modal}
      <Stack gap={16}>
      <PageHeading title={t.title} subtitle={t.subtitle}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />}
        action={<Button data-page-action="create" component={Link} href="/dashboard/units/create" leftSection={<IconPlus size={16} />} className={styles.createButton}>{t.addBtn}</Button>} />

      <ResourceListSummary resource="units" rows={list.rows} stats={list.stats} loading={list.isLoading} error={list.error} statuses={["Occupied", "Available", "Maintenance"]} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: list.exportRows, columns: [null, "code", "floor", "type", "status", "resident"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}
        filterTabs={{
          value: activeTab,
          onChange: value => { setActiveTab(value); setPage(1); },
          items: [
            { value: "All", label: "All Units", count: getCount("All") },
            { value: "Occupied", label: t.status.Occupied, count: getCount("Occupied") },
            { value: "Available", label: t.status.Available, count: getCount("Available") },
            { value: "Maintenance", label: t.status.Maintenance, count: getCount("Maintenance") },
          ],
        }}
      >

        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setUnitNumberFilter(null);
            setFloorFilter(null);
            setTypeFilter(null);
            setActiveTab("All");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thUnitNumber}</Text>}
              placeholder="Select Unit"
              data={unitNumbers}
              size="sm"
              radius="md"
              clearable
              searchable
              value={unitNumberFilter}
              onChange={(value) => { setUnitNumberFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thFloor}</Text>}
              placeholder="Select Floor"
              data={floors}
              size="sm"
              radius="md"
              clearable
              searchable
              value={floorFilter}
              onChange={(value) => { setFloorFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thType}</Text>}
              placeholder="Select Type"
              data={unitTypes}
              size="sm"
              radius="md"
              clearable
              value={typeFilter}
              onChange={(value) => { setTypeFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <ResponsiveDataTable label={t.title}
          rows={list.rows}
          columns={columns} rowKey={(row) => row.id} sort={sortConfig} onSort={handleSort}
          serialNumber={{ label: "No." }}
          message={list.isLoading ? "Loading records..." : list.error ? "Records could not be loaded." : list.total === 0 ? "No records found." : undefined}
          loading={list.isLoading}
          pagination={{ onPageSizeChange: size => { setItemsPerPage(size); setPage(1); }, page: activePage, totalPages: Math.ceil(list.total / itemsPerPage), onChange: setPage,
            label: "Units pages", previousLabel: "Previous page", nextLabel: "Next page", pageLabel: (page) => `Page ${page}`, pageSize: itemsPerPage }}
          footer={<Text size="sm" c="dimmed">Showing {list.total === 0 ? 0 : ((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, list.total)} of {list.total} entries</Text>}
        />
      </ResourceListPanel>
    </Stack>
  );
}
