"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge, Pagination, UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import { IconClipboardList, IconSearch, IconEye, IconEdit, IconTrash, IconPlus, IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function DocumentListPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string | null>("All");
  const [statusFilter, setStatusFilter] = useState<string | null>("All");
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const { lang } = useTranslation();

  const t = {
    en: {
      title: "Document List",
      subtitle: "Manage all documents, contracts, forms, and rules.",
      searchPlaceholder: "Search documents...",
      addNew: "Add New",
      columns: {
        id: "ID",
        name: "Document Name",
        documentType: "Document Type",
        date: "Date",
        status: "Status",
        remark: "Remark",
        actions: "Actions",
      }
    },
    mm: {
      title: "စာရွက်စာတမ်းစာရင်း",
      subtitle: "စာရွက်စာတမ်းများ၊ စာချုပ်များ၊ ဖောင်များနှင့် စည်းမျဉ်းများအားလုံးကို စီမံခန့်ခွဲပါ။",
      searchPlaceholder: "ရှာဖွေရန်...",
      addNew: "အသစ်ထည့်ရန်",
      columns: {
        id: "အမှတ်စဉ်",
        name: "အမည်",
        documentType: "အမျိုးအစား",
        date: "ရက်စွဲ",
        status: "အခြေအနေ",
        remark: "မှတ်ချက်",
        actions: "လုပ်ဆောင်ချက်များ",
      }
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("documents", undefined, false);
  const metadata = useMenuMetadata("documents");
  const mockData = metadata.rows;

  const documentTypes = ["All", ...Array.from(new Set(mockData.map(item => item.documentType)))];

  const pageData = useMenuPage("documents", {
    page: activePage, search: searchQuery, sort: sortConfig, start: dateRange.startDate, end: dateRange.endDate,
    filters: { documentType: typeFilter === "All" ? null : typeFilter, status: statusFilter === "All" ? null : statusFilter },
  });
  const sortedData = pageData.rows;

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

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} fz={28} fw={700} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button data-page-action="create" data-action-resource="documents" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex" radius="md">
          {t.addNew}
        </Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: pageData.exportRows, columns: ["code", "name", "documentType", "date", "status", "remark"] }}
        title={t.title} search={searchQuery} onSearchChange={(value) => { setSearchQuery(value); setPage(1); }}>
        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setSearchQuery("");
            setTypeFilter("All");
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
              label="Document Type"
              placeholder="Filter by type"
              leftSection={<IconFilter size={16} />}
              data={documentTypes}
              value={typeFilter}
              onChange={(value) => { setTypeFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label="Status"
              placeholder="Filter by status"
              leftSection={<IconFilter size={16} />}
              data={["All", "Active", "Archived"]}
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.map(record => String(record.id))} /></Table.Th>
              <Th sorted={sortConfig?.key === 'code'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('code')}>{t.columns.id}</Th>
              <Th sorted={sortConfig?.key === 'name'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('name')}>{t.columns.name}</Th>
              <Th sorted={sortConfig?.key === 'documentType'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('documentType')}>{t.columns.documentType}</Th>
              <Th sorted={sortConfig?.key === 'date'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('date')}>{t.columns.date}</Th>
              <Th sorted={sortConfig?.key === 'status'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('status')}>{t.columns.status}</Th>
              <Th sorted={sortConfig?.key === 'remark'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('remark')}>{t.columns.remark}</Th>
              <Table.Th data-actions-column c="white" style={{ padding: '8px' }}><Text fw={600} size="sm">{t.columns.actions}</Text></Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(item.id)} /></Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}><Text fw={500} size="sm">{item.code}</Text></Table.Td>
                <Table.Td><Text size="sm">{item.name}</Text></Table.Td>
                <Table.Td>
                  <Badge color={item.documentType === 'Contract' ? 'blue' : item.documentType === 'Resident Form' ? 'teal' : 'grape'} variant="light">
                    {item.documentType}
                  </Badge>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}><Text size="sm" c="dimmed">{item.date}</Text></Table.Td>
                <Table.Td>
                  <Badge color={item.status === 'Active' ? 'green' : 'gray'} variant="light">
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td><Text size="sm" c="dimmed">{item.remark}</Text></Table.Td>
                <Table.Td>
                  <Group gap={8}>
                    <ActionIcon variant="light" color="blue" size="sm" onClick={() => crud.openView(item)} title="View"><IconEye size={16} /></ActionIcon>
                    <ActionIcon data-page-action="edit" data-action-resource="documents" variant="light" color="orange" size="sm" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon data-page-action="delete" data-action-resource="documents" variant="light" color="red" size="sm" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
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
