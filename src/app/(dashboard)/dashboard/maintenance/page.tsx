"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useServiceAccess } from "@/components/maintenance/service-access";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Paper, Table, Group, Button, Badge, Stack, Text, Select, ActionIcon, ThemeIcon, TextInput, Pagination, UnstyledButton, Center, Tabs, Collapse, Box, SimpleGrid } from "@mantine/core";
import {  IconPlus, IconFilter, IconEye, IconEdit, IconTrash, IconTool, IconSearch , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";


const translations = {
  en: {
    title: "Maintenance Requests",
    subtitle: "Track and manage property maintenance and repair tickets.",
    addBtn: "New Request",
    searchPlaceholder: "Search requests...",
    filterStatus: "Filter by Status",
    table: {
      requestId: "Request ID",
      unit: "Unit",
      category: "Category",
      priority: "Priority",
      status: "Status",
      date: "Date",
      actions: "Actions",
    },
    categories: {
      Plumbing: "Plumbing",
      Electrical: "Electrical",
      Cleaning: "Cleaning",
    },
    priorities: {
      High: "High",
      Medium: "Medium",
      Low: "Low",
    },
    statuses: {
      Pending: "Pending",
      "In Progress": "In Progress",
      "Rework Requested": "Rework",
      Completed: "Done",
      Done: "Done",
      Cancelled: "Cancelled",
      Declined: "Declined",
    },
    unitLabel: "Unit",
  },
  mm: {
    title: "ပြုပြင်ထိန်းသိမ်းမှု တောင်းဆိုချက်များ",
    subtitle: "အိမ်ခြံမြေ ပြုပြင်ထိန်းသိမ်းမှုနှင့် ပြင်ဆင်ရေးလက်မှတ်များကို ခြေရာခံပြီး စီမံခန့်ခွဲပါ။",
    addBtn: "တောင်းဆိုချက်အသစ်",
    searchPlaceholder: "တောင်းဆိုချက်များကို ရှာဖွေရန်...",
    filterStatus: "အခြေအနေဖြင့် စစ်ထုတ်ရန်",
    table: {
      requestId: "တောင်းဆိုမှုနံပါတ်",
      unit: "အခန်း",
      category: "အမျိုးအစား",
      priority: "ဦးစားပေး",
      status: "အခြေအနေ",
      date: "ရက်စွဲ",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    categories: {
      Plumbing: "ပိုက်ပြင်ခြင်း",
      Electrical: "လျှပ်စစ်",
      Cleaning: "သန့်ရှင်းရေး",
    },
    priorities: {
      High: "အရေးကြီး",
      Medium: "အလယ်အလတ်",
      Low: "သာမန်",
    },
    statuses: {
      Pending: "စောင့်ဆိုင်းဆဲ",
      "In Progress": "ဆောင်ရွက်ဆဲ",
      "Rework Requested": "Rework",
      Completed: "ပြီးစီး (Done)",
      Done: "ပြီးစီး (Done)",
      Cancelled: "ပယ်ဖျက်ပြီး",
      Declined: "ငြင်းပယ်ပြီး",
    },
    unitLabel: "အခန်း",
  },
};

export default function MaintenancePage() {
  const { canManage } = useServiceAccess();
  const crud = useCrud("maintenance-requests");
  const elements = crud.rows.filter((row) => row._raw?.category !== "VIP-Visitor");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string | null>("All");

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const filteredData = elements.filter(item => {
    if (!dateRange.matches(item.date)) return false;
    const matchesTab = activeTab === "All" || item.status === activeTab;
    const matchesPriority = !priorityFilter || item.priority === priorityFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesSearch = !searchQuery || 
      (item.code ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.unit.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesPriority && matchesStatus && matchesSearch;
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  const getCount = (status: string) => {
    if (status === "All") return elements.length;
    return elements.filter(item => item.status === status).length;
  };

  

  const rows = sortedData.map((element, index) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>{index + 1}</Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="sm" variant="light" color={element.status === "Completed" || element.status === "Done" ? "green" : element.priority === "High" ? "red" : "blue"}>
            <IconTool size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500} c={element.status === "Completed" || element.status === "Done" ? "green.7" : undefined}>{element.code}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{t.unitLabel} {element.unit}</Table.Td>
      <Table.Td>{t.categories[element.category as keyof typeof t.categories] || element.category}</Table.Td>
      <Table.Td>{element.assignedStaff || "Unassigned"}</Table.Td>
      <Table.Td>
        <Badge variant="light" color={element.priority === "High" ? "red" : element.priority === "Medium" ? "orange" : "blue"}>
          {t.priorities[element.priority as keyof typeof t.priorities] || element.priority}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Badge variant="dot" color={element.status === "Completed" || element.status === "Done" ? "green" : element.status === "In Progress" ? "blue" : element.status === "Declined" ? "red" : element.status === "Cancelled" ? "gray" : "yellow"}>
          {t.statuses[element.status as keyof typeof t.statuses] || element.status}
        </Badge>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{element.requestDateTime}</Text>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon 
            variant="subtle" 
            color="gray" 
            component={Link} 
            href={`/dashboard/maintenance/${element.id}`}
          >
            <IconEye size={16} />
          </ActionIcon>
          {canManage && <ActionIcon variant="subtle" color="blue" onClick={() => crud.openEdit(element)}>
            <IconEdit size={16} />
          </ActionIcon>}
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2}>{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Group gap="sm">
          {canManage && <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#b0163f">{t.addBtn}</Button>}
        </Group>
      </Group>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [null, "code", "unit", "category", "assignedStaff", "priority", "status", "requestDateTime"] }}
        title={t.title} search={searchQuery} onSearchChange={(value) => { setSearchQuery(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setSearchQuery("");
            setPriorityFilter(null);
            setStatusFilter(null);
            setActiveTab("All");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>Search Request</Text>}
              placeholder={t.searchPlaceholder}
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Priority</Text>}
              placeholder="Select Priority"
              data={["High", "Medium", "Low"]}
              clearable
              value={priorityFilter}
              onChange={(value) => { setPriorityFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={[{ value: "Pending", label: "Pending" }, { value: "Rework Requested", label: t.statuses["Rework Requested"] }, { value: "In Progress", label: "In Progress" }, { value: "Done", label: "Done" }, { value: "Completed", label: "Completed" }, { value: "Declined", label: "Declined" }, { value: "Cancelled", label: "Cancelled" }]}
              clearable
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th c="white" scope="col">No.</Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.requestId}</span>
                    <Center>
                      {sortConfig?.key === 'code' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('unit')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.unit}</span>
                    <Center>
                      {sortConfig?.key === 'unit' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('category')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.category}</span>
                    <Center>
                      {sortConfig?.key === 'category' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">Assigned Staff</Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('priority')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.priority}</span>
                    <Center>
                      {sortConfig?.key === 'priority' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">{t.table.status}</Table.Th>
              <Table.Th c="white">{t.table.date}</Table.Th>
              <Table.Th data-actions-column c="white" ta="right">{t.table.actions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {rows.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(rows.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
