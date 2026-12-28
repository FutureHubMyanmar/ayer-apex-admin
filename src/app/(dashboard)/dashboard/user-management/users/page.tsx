"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";
import { useCrud } from "@/components/crud/use-crud";
import { useResourceOptions, type ResourceRow } from "@/lib/client/use-resource";
import { api } from "@/lib/client/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Modal } from "@mantine/core";
import { useState } from "react";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge, Pagination, UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import { IconUsers, IconChevronLeft, IconSearch, IconEye, IconEdit, IconTrash, IconPlus, IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function UsersPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string | null>("All");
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

  const { lang, mounted } = useTranslation();

  

  const t = {
    en: {
      title: "Users",
      subtitle: "Manage user accounts and their profiles.",
      back: "Back to User Management",
      comingSoon: "User management system is coming soon.",
    },
    mm: {
      title: "အသုံးပြုသူများ",
      subtitle: "အသုံးပြုသူအကောင့်များနှင့် ၎င်းတို့၏ ပရိုဖိုင်များကို စီမံခန့်ခွဲပါ။",
      back: "အသုံးပြုသူစီမံခန့်ခွဲမှုစာမျက်နှာသို့ ပြန်သွားရန်",
      comingSoon: "အသုံးပြုသူစီမံခန့်ခွဲမှုစနစ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("users", undefined, false);
  const metadata = useMenuMetadata("users");
  const mockData = metadata.rows;

  const roles = ["All", ...Array.from(new Set(mockData.map(item => item.role)))];

  const pageData = useMenuPage("users", {
    page: activePage, search: searchQuery, sort: sortConfig, start: dateRange.startDate, end: dateRange.endDate,
    filters: { role: roleFilter === "All" ? null : roleFilter, status: statusFilter === "All" ? null : statusFilter },
  });
  const [editing, setEditing] = useState<ResourceRow | null>(null);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const options = useResourceOptions("roles", !!editing);
  const cache = useQueryClient();
  const saveRole = useMutation({
    mutationFn: (row: ResourceRow) => api("/api/user-directory/role", {
      method: "PATCH", json: { id: row.profileId, source: row.source, roleId: selectedRole },
    }),
    onSuccess: async () => { setEditing(null); await cache.invalidateQueries(); },
  });
  const sortedData = pageData.rows;

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Modal opened={!!editing} onClose={() => setEditing(null)} title={editing?.name}>
        <Stack>
          <Select label="Role" data={options} value={selectedRole} onChange={setSelectedRole} searchable clearable />
          {saveRole.error && <Text c="red">{saveRole.error.message}</Text>}
          <Button data-page-action="edit" loading={saveRole.isPending} onClick={() => editing && saveRole.mutate(editing)}>Save role</Button>
        </Stack>
      </Modal>
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} fz={28} fw={700} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Group>
          <Button 
            component={Link} 
            href="/dashboard/user-management" 
            variant="subtle" 
            leftSection={<IconChevronLeft size={16} />}
            color="gray"
          >
            {t.back}
          </Button>
          <Button data-page-action="create" data-action-resource="users" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex" radius="md">
            Add User
          </Button>
        </Group>
      </Group>

      <ResourceListPanel exportSource={{ rows: pageData.exportRows, columns: ["code", ["name", "email"], "kind", "role", "lastLogin", "status"] }}
        title={t.title} search={searchQuery} onSearchChange={(value) => { setSearchQuery(value); setPage(1); }}>
        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setSearchQuery("");
            setRoleFilter("All");
            setStatusFilter("All");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label="Search"
              placeholder="Search by ID, Name, Email..."
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label="Role"
              placeholder="Filter by role"
              leftSection={<IconFilter size={16} />}
              data={roles}
              value={roleFilter}
              onChange={(value) => { setRoleFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label="Status"
              placeholder="Filter by status"
              leftSection={<IconFilter size={16} />}
              data={["All", ...Array.from(new Set(mockData.map(item => item.status)))]}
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
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>User ID</span>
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
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('name')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>User Info</span>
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
              <Table.Th c="white">{lang === "mm" ? "အမျိုးအစား" : "Type"}</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('role')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Role</span>
                    <Center>
                      {sortConfig?.key === 'role' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('lastLogin')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Last Login</span>
                    <Center>
                      {sortConfig?.key === 'lastLogin' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Status</Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(item.id)} /></Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700} c="dimmed">{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="blue" radius="md">
                      <IconUsers size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={600} c="dark">{item.name}</Text>
                      <Text size="xs" c="dimmed">{item.email}</Text>
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td>{item.kind}</Table.Td>
                <Table.Td>
                  <Badge variant="outline" color="indigo">{item.role}</Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">{item.lastLogin}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge 
                    variant="light" 
                    color={
                      item.status === 'Active' ? 'green' : 
                      item.status === 'Inactive' ? 'gray' : 'red'
                    } 
                    fw={700}
                  >
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    {item.source !== "users" ? <>
                      <ActionIcon component={Link} href={`/dashboard/${item.source === "staff" ? "staff/list" : "residents/directory"}/${encodeURIComponent(item.profileId)}`} title="View profile"><IconEye size={16} /></ActionIcon>
                      <ActionIcon data-page-action="edit" title="Edit role" onClick={() => {
                        saveRole.reset(); setSelectedRole(item.roleId); setEditing(item);
                      }}><IconEdit size={16} /></ActionIcon>
                    </> : <>
                    <ActionIcon variant="subtle" color="gray" onClick={() => crud.openView(item)} title="View"><IconEye size={16} /></ActionIcon>
                    <ActionIcon data-page-action="edit" data-action-resource="users" variant="subtle" color="blue" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon data-page-action="delete" data-action-resource="users" variant="subtle" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                    </>}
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
