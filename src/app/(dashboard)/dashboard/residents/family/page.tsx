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
import {  IconUsers, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import Link from "next/link";

export default function FamilyMembersPage() {
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [memberNameFilter, setMemberNameFilter] = useState<string | null>(null);
  const [primaryResidentFilter, setPrimaryResidentFilter] = useState<string | null>(null);
  const [unitFilter, setUnitFilter] = useState<string | null>(null);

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

  const crud = useCrud("family-members");
  const mockData = crud.rows;

  const memberNames = Array.from(new Set(mockData.map(e => e.name)));
  const primaryResidents = Array.from(new Set(mockData.map(e => e.primaryResident)));
  const unitNumbers = Array.from(new Set(mockData.map(e => e.unit)));

  const filteredData = mockData.filter(item => {
    if (!dateRange.matches(item._raw?.createdAt)) return false;
    const matchesName = !memberNameFilter || item.name === memberNameFilter;
    const matchesPrimary = !primaryResidentFilter || item.primaryResident === primaryResidentFilter;
    const matchesUnit = !unitFilter || item.unit === unitFilter;
    return matchesName && matchesPrimary && matchesUnit && matchesResourceSearch(item, search, ["code","name","primaryResident","unit","relation","status"]);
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
      title: "Family Members",
      subtitle: "Manage family members and additional residents for each unit.",
      comingSoon: "Family member management is coming soon.",
    },
    mm: {
      title: "မိသားစုဝင်များ",
      subtitle: "ယူနစ်တစ်ခုစီအတွက် မိသားစုဝင်များနှင့် ထပ်တိုးနေထိုင်သူများကို စီမံခန့်ခွဲပါ။",
      comingSoon: "မိသားစုဝင်စီမံခန့်ခွဲမှုအသေးစိတ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: "ID", sortKey: "code", render: (item) => <>
                  <Text data-visitor-mono size="sm" fw={700}>{item.code}</Text>
                </> },
    { key: "name", label: "Member Name", sortKey: "name", render: (item) => <>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="cyan" radius="md">
                      <IconUsers size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={500}>{item.name}</Text>
                      <Text size="xs" c="dimmed">Age: {item.age}</Text>
                    </Stack>
                  </Group>
                </> },
    { key: "relation", label: "Relation", sortKey: "relation", render: (item) => <>
                  <Text size="sm">{item.relation}</Text>
                </> },
    { key: "primaryResident", label: "Primary Resident", sortKey: "primaryResident", render: (item) => <>
                  <Text size="sm" fw={500}>{item.primaryResident}</Text>
                </> },
    { key: "column4", label: "Unit", render: (item) => <>
                  <Text size="sm" fw={500}>{item.unit}</Text>
                </> },
    { key: "column5", label: "Status", render: (item) => <>
                  <Badge variant="light" color={item.status === 'Active' ? 'green' : 'gray'} fw={700}>
                    {item.status}
                  </Badge>
                </> },
    { key: "actions", label: "Actions", align: "right", render: (item) => <>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon component={Link} href={`/dashboard/residents/family/${item.id}`} aria-label="View details" variant="light" color="blue"><IconEye size={16} /></ActionIcon>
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
        action={<Button component={Link} href="/dashboard/residents/family/create" leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">
          Create Family Member
        </Button>} />

      <ResourceListSummary rows={mockData} loading={crud.isLoading} error={crud.error} statuses={["Active", "Inactive"]} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [null, "code", "name", "relation", "primaryResident", "unit", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setMemberNameFilter(null);
            setPrimaryResidentFilter(null);
            setUnitFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>Member Name</Text>}
              placeholder="Select Member"
              data={memberNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={memberNameFilter}
              onChange={(value) => { setMemberNameFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Primary Resident</Text>}
              placeholder="Select Resident"
              data={primaryResidents}
              size="sm"
              radius="md"
              clearable
              searchable
              value={primaryResidentFilter}
              onChange={(value) => { setPrimaryResidentFilter(value); setPage(1); }}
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
