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
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconUserPlus, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import Link from "next/link";

export default function MoveInOutPage() {
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [requestTypeFilter, setRequestTypeFilter] = useState<string | null>(null);
  const [residentNameFilter, setResidentNameFilter] = useState<string | null>(null);
  const [unitFilter, setUnitFilter] = useState<string | null>(null);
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
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();

  const crud = useCrud("move-requests");
  const mockData = crud.rows;

  const requestTypes = Array.from(new Set(mockData.map(e => e.type)));
  const residentNames = Array.from(new Set(mockData.map(e => e.residentName)));
  const unitNumbers = Array.from(new Set(mockData.map(e => e.unit)));

  const filteredData = mockData.filter(item => {
    if (!dateRange.matches(item.date)) return false;
    const matchesType = !requestTypeFilter || item.type === requestTypeFilter;
    const matchesName = !residentNameFilter || item.residentName === residentNameFilter;
    const matchesUnit = !unitFilter || item.unit === unitFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesType && matchesName && matchesUnit && matchesStatus && matchesResourceSearch(item, search, ["code","type","residentName","unit","status","date"]);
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
      title: "Move In / Move Out",
      subtitle: "Track resident move-in and move-out requests and history.",
      comingSoon: "Move-in and move-out tracking is coming soon.",
    },
    mm: {
      title: "အဝင် / အထွက်",
      subtitle: "နေထိုင်သူများ အဝင်အထွက် တောင်းဆိုမှုများနှင့် မှတ်တမ်းများကို ခြေရာခံပါ။",
      comingSoon: "အဝင်အထွက် ခြေရာခံမှုအသေးစိတ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: "Request ID", sortKey: "code", render: (item) => <>
                  <Text data-visitor-mono size="sm" fw={700}>{item.code}</Text>
                </> },
    { key: "type", label: "Type", sortKey: "type", render: (item) => <>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color={item.type === 'Move In' ? 'green' : 'orange'} radius="md">
                      <IconUserPlus size={18} />
                    </ThemeIcon>
                    <Text size="sm" fw={500}>{item.type}</Text>
                  </Group>
                </> },
    { key: "residentName", label: "Resident Name", sortKey: "residentName", render: (item) => <>
                  <Text size="sm" fw={500}>{item.residentName}</Text>
                </> },
    { key: "unit", label: "Unit", sortKey: "unit", render: (item) => <>
                  <Text size="sm">{item.unit}</Text>
                </> },
    { key: "column4", label: "Date", render: (item) => <>
                  <Text data-visitor-mono size="sm">{item.date}</Text>
                </> },
    { key: "column5", label: "Status", render: (item) => <>
                  <Badge variant="light" color={item.status === 'Approved' ? 'blue' : item.status === 'Completed' ? 'green' : item.status === 'Rejected' ? 'red' : 'yellow'} fw={700}>
                    {item.status}
                  </Badge>
                </> },
    { key: "actions", label: "Actions", align: "right", render: (item) => <>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon component={Link} href={`/dashboard/residents/move-in-out/${item.id}`} aria-label="View details" variant="light" color="blue"><IconEye size={16} /></ActionIcon>
                    <ActionIcon aria-label="Edit" variant="light" color="yellow" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon aria-label="Delete" variant="light" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </> },
  ];

  return (
    <Stack gap={24}>
      {crud.modal}
      <Stack gap={16}>
      <PageHeading title={t.title} subtitle={t.subtitle}
        breadcrumb={<VisitorBreadcrumb items={[{ label: lang === "mm" ? "နေထိုင်သူ" : "Resident", href: "/dashboard/overview/residents" }, { label: t.title }]} />}
        action={<Button component={Link} href="/dashboard/residents/move-in-out/create" leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">
          Create Move In / Move Out
        </Button>} />

      <ResourceListSummary rows={mockData} loading={crud.isLoading} error={crud.error} statuses={["Pending", "Approved", "Completed"]} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [null, "code", "type", "residentName", "unit", "date", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setRequestTypeFilter(null);
            setResidentNameFilter(null);
            setUnitFilter(null);
            setStatusFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>Request Type</Text>}
              placeholder="Select Type"
              data={requestTypes}
              size="sm"
              radius="md"
              clearable
              value={requestTypeFilter}
              onChange={(value) => { setRequestTypeFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Resident Name</Text>}
              placeholder="Select Resident"
              data={residentNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={residentNameFilter}
              onChange={(value) => { setResidentNameFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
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
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={["Approved", "Pending", "Completed", "Rejected"]}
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
