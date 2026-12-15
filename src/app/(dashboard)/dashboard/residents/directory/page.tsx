"use client";

import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import type { ResourceRow } from "@/lib/client/use-resource";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge, Pagination, UnstyledButton, Center, Tabs, Box, SimpleGrid, Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { IconAddressBook, IconChevronLeft, IconEye, IconEdit, IconTrash, IconPlus, IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import dayjs from "dayjs";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "./resident-directory.module.css";
import tabStyles from "@/components/admin-ui/status-tabs.module.css";

export default function ResidentDirectoryPage() {
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [residentNameFilter, setResidentNameFilter] = useState<string | null>(null);
  const [unitFilter, setUnitFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [phoneFilter, setPhoneFilter] = useState("");
  const [moveInDateFilter, setMoveInDateFilter] = useState<Date | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [activePage, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<string | null>("All");
  const itemsPerPage = 5;

  const { lang } = useTranslation();

  const t = {
    en: {
      title: "Resident List",
      subtitle: "Comprehensive list of all owners and tenants across the property.",
      searchPlaceholder: "Search residents...",
      addNew: "Create Resident",
      columns: {
        id: "ID",
        name: "Name",
        residentType: "Resident Type",
        unit: "Unit",
        phone: "Phone",
        moveInDate: "Move In Date",
        status: "Status",
        actions: "Actions",
      }
    },
    mm: {
      title: "နေထိုင်သူများစာရင်း",
      subtitle: "အိမ်ခြံမြေတစ်ခုလုံးရှိ အိမ်ရှင်များနှင့် အိမ်ငှားများအားလုံး၏ ပြည့်စုံသောစာရင်း။",
      searchPlaceholder: "ရှာဖွေရန်...",
      addNew: "အသစ်ထည့်ရန်",
      columns: {
        id: "အမှတ်စဉ်",
        name: "အမည်",
        residentType: "နေထိုင်သူအမျိုးအစား",
        unit: "အခန်း",
        phone: "ဖုန်းနံပါတ်",
        moveInDate: "စတင်နေထိုင်သည့်နေ့",
        status: "အခြေအနေ",
        actions: "လုပ်ဆောင်ချက်များ",
      }
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("residents");
  const mockData = crud.rows;

  const residentNames = Array.from(new Set(mockData.map(e => e.name)));
  const unitNumbers = Array.from(new Set(mockData.map(e => e.unit)));
  const residentTypes = ["All", ...Array.from(new Set(mockData.map(e => e.residentType)))];
  const phoneDigits = phoneFilter.replace(/\D/g, "");
  const moveInDate = moveInDateFilter ? dayjs(moveInDateFilter).format("YYYY-MM-DD") : null;

  const changeFilter = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setPage(1);
  };

  const filteredData = mockData.filter(item => {
    const matchesTab = activeTab === "All" || item.residentType === activeTab;
    const matchesName = !residentNameFilter || item.name === residentNameFilter;
    const matchesUnit = !unitFilter || item.unit === unitFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesPhone = !phoneDigits || String(item.phone ?? "").replace(/\D/g, "").includes(phoneDigits);
    const matchesMoveInDate = !moveInDate || item.moveInDate === moveInDate;
    return matchesTab && matchesName && matchesUnit && matchesStatus && matchesPhone && matchesMoveInDate && matchesResourceSearch(item, search, ["code","name","unit","phone","residentType","status"]);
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

  const Th = ({ children, reversed, sorted, onSort }: { children: React.ReactNode; reversed: boolean; sorted: boolean; onSort(): void }) => {
    const Icon = sorted ? (reversed ? IconChevronUp : IconChevronDown) : IconSelector;
    return (
      <Table.Th c="white" aria-sort={sorted ? (reversed ? "descending" : "ascending") : "none"}>
        <UnstyledButton onClick={onSort} style={{ display: 'flex', alignItems: 'center', gap: 'var(--mantine-spacing-xs)', width: '100%' }}>
          <Text fw={600} size="sm">{children}</Text>
          <Icon aria-hidden="true" />
        </UnstyledButton>
      </Table.Th>
    );
  };

  const getResidentTypeColor = (type: string) => {
    switch (type) {
      case 'Owner': return 'blue';
      case 'Tenant': return 'teal';
      default: return 'gray';
    }
  };

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.columns.id, sortKey: "code", render: (item) => <><Text data-visitor-mono size="sm">{item.code}</Text></> },
    { key: "name", label: t.columns.name, sortKey: "name", render: (item) => <><Text size="sm">{item.name}</Text></> },
    { key: "residentType", label: t.columns.residentType, sortKey: "residentType", render: (item) => <>
                  <Badge color={getResidentTypeColor(item.residentType)} variant="light">
                    {item.residentType}
                  </Badge>
                </> },
    { key: "unit", label: t.columns.unit, sortKey: "unit", render: (item) => <><Text size="sm">{item.unit}</Text></> },
    { key: "phone", label: t.columns.phone, sortKey: "phone", render: (item) => <>
                  <Text size="sm" style={{ whiteSpace: "nowrap" }}>{item.phone}</Text>
                  {item.appAccess === "Enabled" && (
                    <Badge variant="dot" color="blue" title={`Last app login: ${item.lastAppLogin}`}>Mobile app</Badge>
                  )}
                </> },
    { key: "moveInDate", label: t.columns.moveInDate, sortKey: "moveInDate", render: (item) => <><Text data-visitor-mono size="sm">{item.moveInDate}</Text></> },
    { key: "status", label: t.columns.status, sortKey: "status", render: (item) => <>
                  <Badge color={item.status === 'Active' ? 'green' : 'gray'} variant="light">
                    {item.status}
                  </Badge>
                </> },
    { key: "actions", label: t.columns.actions, align: "right", render: (item) => <>
                  <Group gap={8}>
                    <ActionIcon component={Link} href={`/dashboard/residents/directory/${item.id}`} variant="light" color="blue" size="lg" aria-label={`View ${item.name}`}><IconEye size={16} /></ActionIcon>
                    <ActionIcon variant="light" color="orange" size="lg" aria-label={`Edit ${item.name}`} onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon variant="light" color="red" size="lg" aria-label={`Delete ${item.name}`} onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </> },
  ];

  return (
    <Stack gap={24} className={styles.page}>
      {crud.modal}
      <Stack gap={16}>
      <PageHeading title={t.title} subtitle={t.subtitle}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "နေထိုင်သူ" : "Resident", href: "/dashboard/overview/residents" }, { label: t.title }]} />}
        action={<Button component={Link} href="/dashboard/residents/directory/create" leftSection={<IconPlus size={16} />} className={styles.create} radius="md">
          {t.addNew}
        </Button>} />

      <StatisticCards cards={[
        { label: lang === "mm" ? "စုစုပေါင်း" : "Total Residents", value: mockData.length, tone: "neutral" },
        { label: lang === "mm" ? "အသုံးပြုဆဲ" : "Active", value: mockData.filter((row) => row.status === "Active").length, tone: "success" },
        { label: lang === "mm" ? "အိမ်ရှင်" : "Owners", value: mockData.filter((row) => row.residentType === "Owner").length, tone: "info" },
        { label: lang === "mm" ? "အိမ်ငှား" : "Tenants", value: mockData.filter((row) => row.residentType === "Tenant").length, tone: "warning" },
      ].map((card, index) => ({ ...card, value: crud.isLoading || crud.error ? "—" : card.value,
        note: crud.isLoading || crud.error ? undefined : index === 0 ? `${mockData.length} ${lang === "mm" ? "ဦး" : "residents"}` : `${mockData.length ? Math.round(card.value / mockData.length * 100) : 0}%` }))}
        />
      </Stack>
      <ResourceListPanel title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} toolbarMiddle={
        <Tabs className={tabStyles.statusTabs} value={activeTab} onChange={(value) => changeFilter(setActiveTab, value ?? "All")} color="#b0163f">
          <Tabs.List>
            {residentTypes.map(type => {
              const count = type === "All" ? mockData.length : mockData.filter(i => i.residentType === type).length;
              return (
                <Tabs.Tab key={type} value={type}>
                  <Group gap="xs">
                    <span>{type}</span>
                    <Badge size="xs" variant="filled" color={activeTab === type ? "#b0163f" : "gray"}>{count}</Badge>
                  </Group>
                </Tabs.Tab>
              );
            })}
          </Tabs.List>
        </Tabs>}
      >

        <ListFilterPanel mb="md"
          onReset={() => {
            setResidentNameFilter(null);
            setUnitFilter(null);
            setStatusFilter(null);
            setActiveTab("All");
            setPhoneFilter("");
            setMoveInDateFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <Select
              label={t.columns.name}
              placeholder="Select Resident"
              data={residentNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={residentNameFilter}
              onChange={(value) => changeFilter(setResidentNameFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={t.columns.unit}
              placeholder="Select Unit"
              data={unitNumbers}
              size="sm"
              radius="md"
              clearable
              searchable
              value={unitFilter}
              onChange={(value) => changeFilter(setUnitFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={t.columns.status}
              placeholder="Select Status"
              data={["Active", "Inactive"]}
              size="sm"
              radius="md"
              clearable
              value={statusFilter}
              onChange={(value) => changeFilter(setStatusFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={t.columns.residentType}
              data={residentTypes}
              size="sm"
              radius="md"
              value={activeTab}
              onChange={(value) => changeFilter(setActiveTab, value ?? "All")}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <TextInput
              label={t.columns.phone}
              type="tel"
              placeholder={t.columns.phone}
              size="sm"
              radius="md"
              value={phoneFilter}
              onChange={(event) => changeFilter(setPhoneFilter, event.currentTarget.value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <DatePickerInput
              label={t.columns.moveInDate}
              placeholder={t.columns.moveInDate}
              valueFormat="YYYY-MM-DD"
              size="sm"
              radius="md"
              clearable
              value={moveInDateFilter}
              onChange={(value) => changeFilter(setMoveInDateFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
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
