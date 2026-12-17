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
import {   Title, Paper, Table, Group, Button, TextInput, Stack, Text, ThemeIcon, ActionIcon, Badge , Pagination , UnstyledButton, Center, Collapse, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconEdit, IconTrash, IconBuildingCommunity , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";


const translations = {
  en: {
    title: "Facilities / Common Areas",
    subtitle: "Manage and monitor all shared facilities and common areas.",
    addBtn: "Create Facility",
    searchPlaceholder: "Search facilities...",
    thFacility: "Facility Name",
    thLocation: "Location",
    thOpeningTime: "Opening Time",
    thCloseTime: "Close Time",
    thCapacity: "Capacity",
    thRemark: "Remark",
    thStatus: "Status",
    thActions: "Actions",
    status: {
      "Open": "Open",
      "Cleaning": "Cleaning",
      "Maintenance": "Maintenance"
    }
  },
  mm: {
    title: "အသုံးအဆောင်များ / ဘုံနေရာများ",
    subtitle: "ဘုံအသုံးပြုသည့် အသုံးအဆောင်များနှင့် နေရာအားလုံးကို စီမံခန့်ခွဲပြီး စောင့်ကြည့်ပါ။",
    addBtn: "အသုံးအဆောင်သစ်ထည့်ရန်",
    searchPlaceholder: "အသုံးအဆောင်များ ရှာဖွေရန်...",
    thFacility: "အသုံးအဆောင်အမည်",
    thLocation: "တည်နေရာ",
    thOpeningTime: "ဖွင့်ချိန်",
    thCloseTime: "ပိတ်ချိန်",
    thCapacity: "လူဦးရေ",
    thRemark: "မှတ်ချက်",
    thStatus: "အခြေအနေ",
    thActions: "လုပ်ဆောင်ချက်များ",
    status: {
      "Open": "ဖွင့်ထားသည်",
      "Cleaning": "သန့်ရှင်းရေးလုပ်ဆဲ",
      "Maintenance": "ပြုပြင်ထိန်းသိမ်းဆဲ"
    }
  }
};

export default function FacilitiesPage() {
  const [search, setSearch] = useState("");
  const crud = useCrud("facilities");
  const elements = crud.rows;
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [facilityNameFilter, setFacilityNameFilter] = useState<string | null>(null);
  const [locationFilter, setLocationFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const facilityNames = Array.from(new Set(elements.map(e => e.name)));
  const locations = Array.from(new Set(elements.map(e => e.location)));

  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const filteredData = elements.filter(item => {
    if (!dateRange.matches(item._raw?.createdAt)) return false;
    const matchesName = !facilityNameFilter || item.name === facilityNameFilter;
    const matchesLocation = !locationFilter || item.location === locationFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesName && matchesLocation && matchesStatus && matchesResourceSearch(item, search, ["code","name","location","status"]);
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

  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();
  const t = translations[lang as keyof typeof translations] || translations.en;

  

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "name", label: t.thFacility, sortKey: "name", render: (element) => <>
        <Group gap="sm">
          <ThemeIcon size="md" variant="light" color={element.color} radius="md">
            <IconBuildingCommunity size={18} />
          </ThemeIcon>
          <Stack gap={0}>
            <Text size="sm" fw={700}>{element.name}</Text>
            <Text size="xs" c="dimmed">{element.code}</Text>
          </Stack>
        </Group>
      </> },
    { key: "location", label: t.thLocation, sortKey: "location", render: (element) => <>
        <Text size="sm" fw={500}>{element.location}</Text>
      </> },
    { key: "column2", label: t.thOpeningTime, render: (element) => <>
        <Text size="sm">{element.openingTime}</Text>
      </> },
    { key: "column3", label: t.thCloseTime, render: (element) => <>
        <Text size="sm">{element.closeTime}</Text>
      </> },
    { key: "column4", label: t.thCapacity, render: (element) => <>
        <Text size="sm">{element.capacity}</Text>
      </> },
    { key: "column5", label: t.thRemark, render: (element) => <>
        <Text size="sm" c="dimmed" style={{ maxWidth: 150 }} truncate>{element.remark}</Text>
      </> },
    { key: "status", label: t.thStatus, sortKey: "status", render: (element) => <>
        <Badge 
          variant="dot" 
          color={element.status === "Open" ? "green" : "orange"}
          fw={700}
        >
          {t.status[element.status as keyof typeof t.status] || element.status}
        </Badge>
      </> },
    { key: "actions", label: t.thActions, align: "right", render: (element) => <>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/facilities/${element.id}`} aria-label="View details" variant="light" color="blue"><IconEye size={16} /></ActionIcon>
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
        breadcrumb={<VisitorBreadcrumb items={[{ label: "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />}
        action={<Button component={Link} href="/dashboard/facilities/create" leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">{t.addBtn}</Button>} />

      <ResourceListSummary rows={elements} loading={crud.isLoading} error={crud.error} statuses={["Open", "Closed", "Under Maintenance"]} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [null, ["name", "code"], "location", "openingTime", "closeTime", "capacity", "remark", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setFacilityNameFilter(null);
            setLocationFilter(null);
            setStatusFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thFacility}</Text>}
              placeholder="Select Facility"
              data={facilityNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={facilityNameFilter}
              onChange={(value) => { setFacilityNameFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thLocation}</Text>}
              placeholder="Select Location"
              data={locations}
              size="sm"
              radius="md"
              clearable
              searchable
              value={locationFilter}
              onChange={(value) => { setLocationFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thStatus}</Text>}
              placeholder="Select Status"
              data={["Open", "Closed", "Under Maintenance", "Cleaning", "Maintenance"]}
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
