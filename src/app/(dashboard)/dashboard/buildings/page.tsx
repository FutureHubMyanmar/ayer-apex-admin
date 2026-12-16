"use client";

import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListSummary } from "@/components/crud/resource-list-summary";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import type { ResourceRow } from "@/lib/client/use-resource";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, TextInput, Stack, Text, ThemeIcon, ActionIcon, Badge , Pagination , UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconPlus, IconEye, IconEdit, IconTrash, IconBuilding , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";


const translations = {
  en: {
    title: "Buildings / Towers",
    subtitle: "Manage and monitor all building structures within the property.",
    addBtn: "Create Building",
    searchPlaceholder: "Search buildings by name or ID...",
    thBuilding: "Building Name",
    thFloors: "Total Floors",
    thUnits: "Total Units",
    thStatus: "Status",
    thActions: "Actions",
    status: {
      "Active": "Active",
      "Under Maintenance": "Under Maintenance"
    }
  },
  mm: {
    title: "အဆောက်အဦးများ / မျှော်စင်များ",
    subtitle: "အိမ်ခြံမြေအတွင်းရှိ အဆောက်အဦးတည်ဆောက်ပုံအားလုံးကို စီမံခန့်ခွဲပြီး စောင့်ကြည့်ပါ။",
    addBtn: "အဆောက်အဦးအသစ်ထည့်ရန်",
    searchPlaceholder: "အဆောက်အဦးအမည် သို့မဟုတ် ID ဖြင့် ရှာဖွေရန်...",
    thBuilding: "အဆောက်အဦးအမည်",
    thFloors: "စုစုပေါင်းအလွှာ",
    thUnits: "စုစုပေါင်းယူနစ်",
    thStatus: "အခြေအနေ",
    thActions: "လုပ်ဆောင်ချက်များ",
    status: {
      "Active": "အသုံးပြုဆဲ",
      "Under Maintenance": "ပြုပြင်ထိန်းသိမ်းဆဲ"
    }
  }
};

export default function BuildingsPage() {
  const [search, setSearch] = useState("");
  const crud = useCrud("buildings");
  const elements = crud.rows;
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [buildingNameFilter, setBuildingNameFilter] = useState<string | null>(null);
  const [buildingIdFilter, setBuildingIdFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = 5;

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const buildingNames = Array.from(new Set(elements.map(e => e.name)));
  const buildingIds = Array.from(new Set(elements.map(e => e.id)));

  const filteredData = elements.filter(item => {
    if (!dateRange.matches(item._raw?.createdAt)) return false;
    const matchesName = !buildingNameFilter || item.name === buildingNameFilter;
    const matchesId = !buildingIdFilter || item.id === buildingIdFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesName && matchesId && matchesStatus && matchesResourceSearch(item, search, ["code","name","status"]);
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

  const { lang, mounted } = useTranslation();
  const t = translations[lang as keyof typeof translations] || translations.en;

  

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.thBuilding, sortKey: "code", render: (element) => <>
        <Group gap="sm">
          <ThemeIcon size="md" variant="light" color={element.color} radius="md">
            <IconBuilding size={18} />
          </ThemeIcon>
          <Stack gap={0}>
            <Text size="sm" fw={700}>{element.name}</Text>
            <Text size="xs" c="dimmed">{element.code}</Text>
          </Stack>
        </Group>
      </> },
    { key: "floors", label: t.thFloors, sortKey: "floors", render: (element) => <>
        <Text size="sm" fw={500}>{element.floors}</Text>
      </> },
    { key: "units", label: t.thUnits, sortKey: "units", render: (element) => <>
        <Text size="sm" fw={500}>{element.units}</Text>
      </> },
    { key: "status", label: t.thStatus, sortKey: "status", render: (element) => <>
        <Badge 
          variant="dot" 
          color={element.status === "Active" ? "green" : "orange"}
          fw={700}
        >
          {t.status[element.status as keyof typeof t.status] || element.status}
        </Badge>
      </> },
    { key: "actions", label: t.thActions, align: "right", render: (element) => <>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/buildings/${element.id}`} aria-label="View details" variant="light" color="blue"><IconEye size={16} /></ActionIcon>
          <ActionIcon aria-label="Edit" variant="light" color="yellow" onClick={() => crud.openEdit(element)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon aria-label="Delete" variant="light" color="red" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </> },
  ];

  return (
    <Stack gap={24}>
      {crud.modal}
      <Stack gap={16}>
      <PageHeading title={t.title} subtitle={t.subtitle}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />}
        action={<Button component={Link} href="/dashboard/buildings/create" leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">{t.addBtn}</Button>} />

      <ResourceListSummary rows={elements} loading={crud.isLoading} error={crud.error} statuses={["Active", "Under Maintenance"]} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [null, ["code", "name"], "floors", "units", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setBuildingNameFilter(null);
            setBuildingIdFilter(null);
            setStatusFilter(null);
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
              value={buildingNameFilter}
              onChange={(value) => { setBuildingNameFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Building ID</Text>}
              placeholder="Select ID"
              data={buildingIds}
              size="sm"
              radius="md"
              clearable
              searchable
              value={buildingIdFilter}
              onChange={(value) => { setBuildingIdFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thStatus}</Text>}
              placeholder={t.thStatus}
              data={["Active", "Under Maintenance"]}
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

        <ResponsiveDataTable label={t.title}
          rows={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}
          columns={columns} rowKey={(row) => row.id} sort={sortConfig} onSort={handleSort} serialNumber={{ label: "No." }}
          message={crud.isLoading ? "Loading records..." : crud.error ? "Records could not be loaded." : sortedData.length === 0 ? "No records found." : undefined}
          pagination={{ page: activePage, totalPages: Math.ceil(sortedData.length / itemsPerPage), onChange: setPage, label: "Pages", previousLabel: "Previous page", nextLabel: "Next page", pageLabel: (page) => `Page ${page}`, pageSize: itemsPerPage }}
          footer={<Text size="sm" c="dimmed">Showing {sortedData.length === 0 ? 0 : ((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, sortedData.length)} of {sortedData.length} entries</Text>}
        />
      </ResourceListPanel>
    </Stack>
  );
}
