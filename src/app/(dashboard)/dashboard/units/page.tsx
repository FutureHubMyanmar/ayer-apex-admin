"use client";

import { ResourceListSummary } from "@/components/crud/resource-list-summary";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useEffect, useState } from "react";
import { Title, Paper, Table, Group, Button, TextInput, Badge, Stack, ActionIcon, Text, ThemeIcon, Pagination, UnstyledButton, Center, Tabs, Select, Collapse, Box, SimpleGrid } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconEdit, IconTrash, IconBuildingCommunity , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "./units-list.module.css";
import tabStyles from "@/components/admin-ui/status-tabs.module.css";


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
  const crud = useCrud("units");
  const elements = crud.rows;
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

  const unitNumbers = Array.from(new Set(elements.map(e => e.id)));
  const unitTypes = Array.from(new Set(elements.map(e => e.type)));
  const floors = Array.from(new Set(elements.map(e => e.floor.toString())));

  const filteredData = elements.filter(item => {
    const matchesTab = activeTab === "All" || item.status === activeTab;
    const matchesUnitNumber = !unitNumberFilter || item.id === unitNumberFilter;
    const matchesType = !typeFilter || item.type === typeFilter;
    const matchesFloor = !floorFilter || item.floor.toString() === floorFilter;
    return matchesTab && matchesUnitNumber && matchesType && matchesFloor && matchesResourceSearch(item, search, ["code","unitNumber","floor","building","type","resident","status"]);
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

  const [activePage, setPage] = useState(1);
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  const getCount = (status: string) => {
    if (status === "All") return elements.length;
    return elements.filter(item => item.status === status).length;
  };

  

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.thUnitNumber, sortKey: "code", render: (item) => <Group gap="sm" wrap="nowrap"><ThemeIcon size="sm" variant="light" color={item.color}><IconBuildingCommunity size={16} /></ThemeIcon><Text size="sm" fw={500}>{item.code}</Text></Group> },
    { key: "floor", label: t.thFloor, sortKey: "floor", render: (item) => item.floor },
    { key: "type", label: t.thType, sortKey: "type", render: (item) => t.types[item.type as keyof typeof t.types] || item.type },
    { key: "status", label: t.thStatus, sortKey: "status", render: (item) => <Badge variant="dot" color={item.status === "Occupied" ? "blue" : item.status === "Available" ? "green" : "orange"}>{t.status[item.status as keyof typeof t.status] || item.status}</Badge> },
    { key: "resident", label: t.thResident, render: (item) => <Text size="sm" c={item.resident === "-" ? "dimmed" : "inherit"}>{item.resident}</Text> },
    { key: "actions", label: t.thActions, align: "right", render: (item) => <Group gap={4} justify="flex-end" wrap="nowrap">
      <ActionIcon component={Link} href={`/dashboard/units/${item.id}`} aria-label="View details" variant="light" color="blue"><IconEye size={16} /></ActionIcon>
      <ActionIcon aria-label="Edit" variant="light" color="yellow" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
      <ActionIcon aria-label="Delete" variant="light" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
    </Group> },
  ];

  return (
    <Stack gap={24} className={styles.page}>
      {crud.modal}
      <Stack gap={16}>
      <PageHeading title={t.title} subtitle={t.subtitle}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "အိမ်ခြံမြေ" : "Property", href: "/dashboard/overview/property" }, { label: t.title }]} />}
        action={<Button component={Link} href="/dashboard/units/create" leftSection={<IconPlus size={16} />} className={styles.createButton}>{t.addBtn}</Button>} />

      <ResourceListSummary rows={elements} loading={crud.isLoading} error={crud.error} statuses={["Occupied", "Available", "Maintenance"]} />
      </Stack>

      <ResourceListPanel title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} toolbarMiddle={
        <Tabs className={tabStyles.statusTabs} value={activeTab} onChange={(val) => { setActiveTab(val); setPage(1); }} color="#b0163f">
          <Tabs.List>
            <Tabs.Tab value="All">
              <Group gap="xs">
                <span>All Units</span>
                <Badge size="xs" variant="filled" color={activeTab === "All" ? "#b0163f" : "gray"}>{getCount("All")}</Badge>
              </Group>
            </Tabs.Tab>
            <Tabs.Tab value="Occupied">
              <Group gap="xs">
                <span>{t.status.Occupied}</span>
                <Badge size="xs" variant="filled" color={activeTab === "Occupied" ? "#b0163f" : "gray"}>{getCount("Occupied")}</Badge>
              </Group>
            </Tabs.Tab>
            <Tabs.Tab value="Available">
              <Group gap="xs">
                <span>{t.status.Available}</span>
                <Badge size="xs" variant="filled" color={activeTab === "Available" ? "#b0163f" : "gray"}>{getCount("Available")}</Badge>
              </Group>
            </Tabs.Tab>
            <Tabs.Tab value="Maintenance">
              <Group gap="xs">
                <span>{t.status.Maintenance}</span>
                <Badge size="xs" variant="filled" color={activeTab === "Maintenance" ? "#b0163f" : "gray"}>{getCount("Maintenance")}</Badge>
              </Group>
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>}
      >

        <ListFilterPanel mb="xl"
          onReset={() => {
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
          </SimpleGrid>
        </ListFilterPanel>

        <ResponsiveDataTable label={t.title}
          rows={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}
          columns={columns} rowKey={(row) => row.id} sort={sortConfig} onSort={handleSort}
          serialNumber={{ label: "No." }}
          message={crud.isLoading ? "Loading records..." : crud.error ? "Records could not be loaded." : sortedData.length === 0 ? "No records found." : undefined}
          pagination={{ page: activePage, totalPages: Math.ceil(sortedData.length / itemsPerPage), onChange: setPage,
            label: "Units pages", previousLabel: "Previous page", nextLabel: "Next page", pageLabel: (page) => `Page ${page}`, pageSize: itemsPerPage }}
          footer={<Text size="sm" c="dimmed">Showing {sortedData.length === 0 ? 0 : ((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, sortedData.length)} of {sortedData.length} entries</Text>}
        />
      </ResourceListPanel>
    </Stack>
  );
}
