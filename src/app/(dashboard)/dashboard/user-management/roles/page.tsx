"use client";
import { SidebarPermissionMatrix } from "@/components/dashboard/sidebar-permission-matrix";
import { SegmentedControl } from "@mantine/core";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";


import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { useListFilters } from "@/components/crud/use-list-filters";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useState } from "react";
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center } from "@mantine/core";
import {  IconKey, IconChevronLeft, IconSearch, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function RolesPage() {
  const [tab, setTab] = useState("sidebar");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  

  const [activePage, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang, mounted } = useTranslation();

  

  const t = {
    en: {
      title: "Roles & Permissions",
      subtitle: "Define and manage user roles and their access permissions.",
      back: "Back to User Management",
      comingSoon: "Role and permission management is coming soon.",
    },
    mm: {
      title: "အခန်းကဏ္ဍနှင့် ခွင့်ပြုချက်များ",
      subtitle: "အသုံးပြုသူအခန်းကဏ္ဍများနှင့် ၎င်းတို့၏ ဝင်ရောက်ခွင့်များကို သတ်မှတ်ပြီး စီမံခန့်ခွဲပါ။",
      back: "အသုံးပြုသူစီမံခန့်ခွဲမှုစာမျက်နှာသို့ ပြန်သွားရန်",
      comingSoon: "အခန်းကဏ္ဍနှင့် ခွင့်ပြုချက်စီမံခန့်ခွဲမှုအား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("roles", undefined, false);
  const metadata = useMenuMetadata("roles");
  const mockData = metadata.rows;

  const filters = useListFilters(mockData, {"name": "Role", "status": "Status"}, () => setPage(1), () => setSearch(""));
  const pageData = useMenuPage("roles", { page: activePage, search, sort: sortConfig,
    filters: filters.values, start: filters.start, end: filters.end });
  const sortedData = pageData.rows;

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="apex">{t.title}</Title>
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
        <Button data-page-action="create" data-action-resource="roles" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex" radius="md">
          {lang === "mm" ? "Role အသစ်ထည့်ရန်" : "Create Role"}
        </Button>
        </Group>
      </Group>

      
      <SegmentedControl value={tab} onChange={setTab} style={{ alignSelf: "flex-start" }} data={[
        { value: "sidebar", label: lang === "mm" ? "အသုံးပြုခွင့်များ" : "Access Rights" },
        { value: "roles", label: lang === "mm" ? "Role စာရင်း" : "Role list" },
      ]} />
      <div hidden={tab === "roles"}><SidebarPermissionMatrix /></div>
      {tab === "roles" && <ResourceListPanel exportSource={{ rows: pageData.exportRows, columns: ["code", ["name", "description"], "users", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        {filters.panel}
        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.map(record => String(record.id))} /></Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Role ID</span>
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
                    <span>Role Name & Description</span>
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
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('description')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Active Users</span>
                    <Center>
                      {sortConfig?.key === 'description' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('users')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Status</span>
                    <Center>
                      {sortConfig?.key === 'users' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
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
                    <ThemeIcon size="md" variant="light" color="teal" radius="md">
                      <IconKey size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={600} c="dark">{item.name}</Text>
                      <Text size="xs" c="dimmed">{item.description}</Text>
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Badge variant="dot" color="blue" size="lg">{item.users} Users</Badge>
                </Table.Td>
                <Table.Td>
                  <Badge 
                    variant="light" 
                    color={item.status === 'Active' ? 'green' : 'gray'} 
                    fw={700}
                  >
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon variant="subtle" color="gray" title="View details" aria-label="View details" onClick={() => crud.openView(item)}><IconEye size={16} /></ActionIcon>
                    <ActionIcon data-page-action="edit" data-action-resource="roles" variant="subtle" color="blue" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon data-page-action="delete" data-action-resource="roles" variant="subtle" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {pageData.total ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, pageData.total)} of {pageData.total} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(pageData.total / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
      </ResourceListPanel>}
    </Stack>
  );
}
