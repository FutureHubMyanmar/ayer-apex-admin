"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import Link from "next/link";
import { useState } from "react";
import { Title, Paper, Table, Group, Button, Badge, Stack, Text, Avatar, TextInput, ActionIcon, Pagination, UnstyledButton, Center, Select, Collapse, Box, SimpleGrid } from "@mantine/core";
import {  IconUserPlus, IconSearch, IconShieldLock, IconEdit, IconTrash, IconEye , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Dashboard user accounts",
    subtitle: "Manage dashboard access and user roles.",
    addBtn: "Add user account",
    employees: "Employee Management",
    searchPlaceholder: "Search accounts by name, email or role...",
    table: {
      user: "User",
      role: "Role",
      status: "Status",
      actions: "Actions",
    },
    roles: {
      Admin: "Admin",
      Manager: "Manager",
      Staff: "Staff",
    },
    statuses: {
      Active: "Active",
      Inactive: "Inactive",
    },
  },
  mm: {
    title: "ဒက်ရှ်ဘုတ် အသုံးပြုသူအကောင့်များ",
    subtitle: "ဒက်ရှ်ဘုတ် ဝင်ရောက်ခွင့်နှင့် အသုံးပြုသူအဆင့်များကို စီမံပါ။",
    addBtn: "အသုံးပြုသူအကောင့် ထည့်ရန်",
    employees: "ဝန်ထမ်းစီမံခန့်ခွဲမှု",
    searchPlaceholder: "အမည်၊ အီးမေးလ် သို့မဟုတ် ရာထူးဖြင့် ရှာဖွေရန်...",
    table: {
      user: "အသုံးပြုသူ",
      role: "ရာထူး",
      status: "အခြေအနေ",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    roles: {
      Admin: "စီမံခန့်ခွဲသူ",
      Manager: "မန်နေဂျာ",
      Staff: "ဝန်ထမ်း",
    },
    statuses: {
      Active: "အသုံးပြုဆဲ",
      Inactive: "ရပ်နားထား",
    },
  },
};

export default function StaffPage() {
  const crud = useCrud("users");
  const elements = crud.rows;
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [roleFilter, setRoleFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [search, setSearch] = useState("");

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
    if (!dateRange.matches(item._raw?.createdAt)) return false;
    const matchesRole = !roleFilter || item.role === roleFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesRole && matchesStatus && matchesResourceSearch(item, search, ["code", "name", "email", "role", "status"]);
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <Avatar radius="xl" color={element.color} size="sm">{element.name.charAt(0)}</Avatar>
          <div>
            <Text size="sm" fw={500}>{element.name}</Text>
            <Text size="xs" c="dimmed">{element.email}</Text>
          </div>
        </Group>
      </Table.Td>
      <Table.Td>
        <Badge variant="light" color={element.role === "Admin" ? "red" : element.role === "Manager" ? "blue" : "gray"}>
          {t.roles[element.role as keyof typeof t.roles] || element.role}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Badge variant="dot" color={element.status === "Active" ? "green" : "gray"}>
          {t.statuses[element.status as keyof typeof t.statuses] || element.status}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon title="View details" onClick={() => crud.openView(element)} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
          <ActionIcon component={Link} href="/dashboard/user-management/roles" variant="subtle" color="blue"><IconShieldLock size={16} /></ActionIcon>
          <ActionIcon data-page-action="edit" data-action-resource="users" variant="subtle" color="blue" onClick={() => crud.openEdit(element)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon data-page-action="delete" data-action-resource="users" variant="subtle" color="red" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb title={t.title} />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Group>
          <Button component={Link} href="/dashboard/overview/staff" variant="light">{t.employees}</Button>
          <Button data-page-action="create" data-action-resource="users" onClick={() => crud.openCreate()} leftSection={<IconUserPlus size={16} />} color="apex">{t.addBtn}</Button>
        </Group>
      </Group>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [["name", "email"], "role", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
          <ListFilterPanel mt="md" mb="md"
            onReset={() => {
              dateRange.reset();
              setRoleFilter(null);
              setStatusFilter(null);
              setSearch("");
              setPage(1);
            }}
          >
            <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
              <Select
                label={<Text fw={600} size="sm" mb={5}>Role</Text>}
                placeholder="Role"
                data={["Admin", "Manager", "Staff"]}
                size="md"
                radius="md"
                clearable
                value={roleFilter}
                onChange={(value) => { setRoleFilter(value); setPage(1); }}
              />
              <Select
                label={<Text fw={600} size="sm" mb={5}>Status</Text>}
                placeholder="Status"
                data={["Active", "Inactive"]}
                size="md"
                radius="md"
                clearable
                value={statusFilter}
                onChange={(value) => { setStatusFilter(value); setPage(1); }}
              />
              <ListDateFields range={dateRange} />
            </SimpleGrid>
          </ListFilterPanel>

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.user}</span>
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
                <UnstyledButton onClick={() => handleSort('name')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.role}</span>
                    <Center>
                      {sortConfig?.key === 'name' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('email')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.status}</span>
                    <Center>
                      {sortConfig?.key === 'email' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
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
          <Pagination total={Math.max(1, Math.ceil(rows.length / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
