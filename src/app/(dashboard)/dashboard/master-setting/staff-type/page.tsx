"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useMenuPage } from "@/lib/client/menu-page";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge, Pagination, UnstyledButton, Collapse, Box, SimpleGrid, Select, Center } from "@mantine/core";
import { IconUsers, IconSearch, IconEye, IconEdit, IconTrash, IconPlus, IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";

export default function StaffTypePage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>("All");
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang } = useTranslation();

  const t = {
    en: {
      title: "Staff Types",
      subtitle: "Manage property staff classifications and roles",
      searchPlaceholder: "Search staff types...",
      addNew: "Add New Type",
      columns: {
        id: "ID",
        name: "Type Name",
        description: "Description",
        status: "Status",
        count: "Total Staff",
        actions: "Actions"
      },
      types: {
        "Security Guard": "Security Guard",
        "Cleaning Staff": "Cleaning Staff",
        "Technician": "Technician",
        "Manager": "Manager",
        "Admin": "Admin"
      }
    },
    mm: {
      title: "ဝန်ထမ်းအမျိုးအစားများ",
      subtitle: "အိမ်ခြံမြေဝန်ထမ်းအမျိုးအစားများနှင့် အခန်းကဏ္ဍများကို စီမံခန့်ခွဲပါ",
      searchPlaceholder: "အမျိုးအစားများကို ရှာဖွေရန်...",
      addNew: "အသစ်ထည့်ရန်",
      columns: {
        id: "အမှတ်စဉ်",
        name: "အမျိုးအစားအမည်",
        description: "ဖော်ပြချက်",
        status: "အခြေအနေ",
        count: "ဝန်ထမ်းစုစုပေါင်း",
        actions: "လုပ်ဆောင်ချက်များ"
      },
      types: {
        "Security Guard": "လုံခြုံရေးဝန်ထမ်း",
        "Cleaning Staff": "သန့်ရှင်းရေးဝန်ထမ်း",
        "Technician": "နည်းပညာကျွမ်းကျင်သူ",
        "Manager": "မန်နေဂျာ",
        "Admin": "အက်ဒမင်"
      }
    }
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("staff-types", undefined, false);

  const pageData = useMenuPage("staff-types", {
    page: activePage, search: searchQuery, sort: sortConfig, start: dateRange.startDate, end: dateRange.endDate,
    filters: { status: statusFilter === "All" ? null : statusFilter },
  });
  const sortedData = pageData.rows;

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const Th = ({ children, reversed, sorted, onSort }: { children: React.ReactNode; reversed: boolean; sorted: boolean; onSort(): void }) => {
    const Icon = sorted ? (reversed ? IconChevronUp : IconChevronDown) : IconSelector;
    return (
      <Table.Th c="white">
        <UnstyledButton onClick={onSort} style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '8px' }}>
          <Text fw={600} size="sm">{children}</Text>
          <Icon size={14} stroke={1.5} style={{ color: sorted ? 'var(--ayer-accent)' : 'gray' }} />
        </UnstyledButton>
      </Table.Th>
    );
  };

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="md" variant="light" color="blue" radius="md">
            <IconUsers size={18} />
          </ThemeIcon>
          <Stack gap={0}>
            <Text size="sm" fw={700}>{t.types[element.name as keyof typeof t.types] || element.name}</Text>
            <Text size="xs" c="dimmed">{element.code}</Text>
          </Stack>
        </Group>
      </Table.Td>
      <Table.Td>
        <Text size="sm" c="dimmed">{element.description}</Text>
      </Table.Td>
      <Table.Td>
        <Badge color={element.status === 'Active' ? 'green' : 'gray'} variant="light">
          {element.status}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Badge size="lg" circle color="blue" variant="filled">{element.count}</Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={8}>
          <ActionIcon variant="subtle" color="gray" title="View details" aria-label="View details" onClick={() => crud.openView(element)}><IconEye size={16} /></ActionIcon>
          <ActionIcon data-page-action="edit" data-action-resource="staff-types" variant="light" color="orange" size="sm" onClick={() => crud.openEdit(element)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon data-page-action="delete" data-action-resource="staff-types" variant="light" color="red" size="sm" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} fz={28} fw={700} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm" fw={500}>{t.subtitle}</Text>
        </Stack>
        <Button data-page-action="create" data-action-resource="staff-types" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex" radius="md">
          {t.addNew}
        </Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: pageData.exportRows, columns: [["name", "code"], "description", "status", "count"] }}
        title={t.title} search={searchQuery} onSearchChange={(value) => { setSearchQuery(value); setPage(1); }}>
        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setSearchQuery("");
            setStatusFilter("All");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label="Search"
              placeholder={t.searchPlaceholder}
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label="Status"
              placeholder="Filter by status"
              leftSection={<IconFilter size={16} />}
              data={["All", "Active", "Inactive"]}
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.map(record => String(record.id))} /></Table.Th>
              <Th sorted={sortConfig?.key === 'name'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('name')}>{t.columns.name}</Th>
              <Th sorted={sortConfig?.key === 'description'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('description')}>{t.columns.description}</Th>
              <Th sorted={sortConfig?.key === 'status'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('status')}>{t.columns.status}</Th>
              <Th sorted={sortConfig?.key === 'count'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('count')}>{t.columns.count}</Th>
              <Table.Th data-actions-column c="white" style={{ padding: '8px' }}><Text fw={600} size="sm">{t.columns.actions}</Text></Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>

        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {pageData.total > 0 ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, pageData.total)} of {pageData.total} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(pageData.total / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      </ResourceListPanel>
    </Stack>
  );
}
