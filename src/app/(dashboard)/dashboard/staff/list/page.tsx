"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useState } from "react";
import Link from "next/link";
import {
  ActionIcon, Alert, Badge, Box, Button, Group, Loader, Pagination, Paper, Select, SimpleGrid,
  Stack, Table, Text, TextInput, Title, UnstyledButton,
} from "@mantine/core";
import { IconChevronDown, IconChevronLeft, IconChevronUp, IconEdit, IconEye, IconFilter, IconPlus, IconSearch, IconSelector, IconTrash } from "@tabler/icons-react";
import { useCrud } from "@/components/crud/use-crud";
import { useEmployeeAccess } from "@/components/staff/employee-access";
import { useTranslation } from "@/hooks/useTranslation";

const labels = {
  en: {
    back: "Employee dashboard", title: "Employee directory", add: "Add employee",
    search: "Search employees", searchHint: "Name, employee ID, contact or position",
    all: "All", unassigned: "Unassigned", department: "Department", status: "Status",
    code: "Employee ID", name: "Name", staffType: "Employee type", role: "Position", joinDate: "Join date",
    actions: "Actions", view: "View profile", edit: "Edit employee", remove: "Delete employee",
    loading: "Loading employees…", error: "Could not load the employee directory.", retry: "Try again",
    empty: "No employees have been added.", noMatches: "No employees match these filters.", clear: "Clear filters",
    active: "Active", leave: "On leave", inactive: "Inactive", resigned: "Resigned",
    range: (start: number, end: number, total: number) => `Showing ${start}–${end} of ${total} employees`,
  },
  mm: {
    back: "ဝန်ထမ်း ဒက်ရှ်ဘုတ်", title: "ဝန်ထမ်းစာရင်း", add: "ဝန်ထမ်းထည့်ရန်",
    search: "ဝန်ထမ်း ရှာရန်", searchHint: "အမည်၊ ဝန်ထမ်းအမှတ်၊ ဆက်သွယ်ရန် သို့မဟုတ် ရာထူး",
    all: "အားလုံး", unassigned: "မသတ်မှတ်ရသေး", department: "ဌာန", status: "အခြေအနေ",
    code: "ဝန်ထမ်းအမှတ်", name: "အမည်", staffType: "ဝန်ထမ်းအမျိုးအစား", role: "ရာထူး", joinDate: "အလုပ်ဝင်ရက်",
    actions: "လုပ်ဆောင်ချက်များ", view: "ကိုယ်ရေးဖိုင် ကြည့်ရန်", edit: "ဝန်ထမ်းအချက်အလက် ပြင်ရန်", remove: "ဝန်ထမ်း ဖျက်ရန်",
    loading: "ဝန်ထမ်းစာရင်း ရယူနေသည်…", error: "ဝန်ထမ်းစာရင်းကို ရယူ၍ မရပါ။", retry: "ပြန်လည်ကြိုးစားရန်",
    empty: "ဝန်ထမ်း မထည့်ရသေးပါ။", noMatches: "ရွေးထားသည့် စံနှုန်းများနှင့် ကိုက်ညီသော ဝန်ထမ်း မရှိပါ။", clear: "စစ်ထုတ်ချက်များ ဖယ်ရှားရန်",
    active: "အလုပ်လုပ်ဆဲ", leave: "ခွင့်ယူထား", inactive: "ရပ်နားထား", resigned: "အလုပ်ထွက်ထား",
    range: (start: number, end: number, total: number) => `ဝန်ထမ်း ${total} ဦးအနက် ${start} မှ ${end} အထိ`,
  },
};

const columns = ["code", "name", "staffType", "role", "dept", "joinDate", "status"] as const;
type SortKey = typeof columns[number];
const pageSize = 5;

export default function EmployeeDirectoryPage() {
  const { lang } = useTranslation();
  const t = labels[lang];
  const crud = useCrud("staff");
  const { canManage } = useEmployeeAccess();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({ key: "name", ascending: true });

  const typeCounts = new Map<string, number>();
  for (const employee of crud.rows) {
    typeCounts.set(employee.staffType, (typeCounts.get(employee.staffType) ?? 0) + 1);
  }
  const departments = Array.from(new Set<string>(crud.rows.map(employee => employee.dept))).sort();
  const statuses = Array.from(new Set<string>(["Active", "On Leave", "Inactive", ...crud.rows.map(employee => employee.status)]));
  const statusLabels: Record<string, string> = { Active: t.active, "On Leave": t.leave, Inactive: t.inactive, Resigned: t.resigned };
  const typeColors: Record<string, string> = { "Security Guard": "red", "Cleaning Staff": "teal", Technician: "orange", Manager: "grape" };
  const query = search.trim().toLowerCase();
  const filtered = crud.rows.filter(employee => {
    if (!dateRange.matches(employee.joinDate)) return false;
    if (type !== null && employee.staffType !== type) return false;
    if (department && employee.dept !== department) return false;
    if (status && employee.status !== status) return false;
    return !query || [employee.code, employee.name, employee.email, employee.phone, employee.role, employee.dept]
      .some(value => String(value ?? "").toLowerCase().includes(query));
  });
  const collator = new Intl.Collator(lang === "mm" ? "my" : "en", { numeric: true, sensitivity: "base" });
  filtered.sort((left, right) => {
    const order = collator.compare(String(left[sort.key] ?? ""), String(right[sort.key] ?? ""));
    return sort.ascending ? order : -order;
  });
  const pages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.min(page, Math.max(1, pages));
  const offset = (currentPage - 1) * pageSize;

  function clearFilters() {
    setType(null);
    setDepartment(null);
    setStatus(null);
    setSearch("");
    setPage(1);
  }

  return (
    <Stack gap="lg" p="md">
      <VisitorBreadcrumb />
      {canManage && crud.modal}
      <Button component={Link} href="/dashboard/overview/staff" variant="subtle" size="compact-sm"
        w="fit-content" leftSection={<IconChevronLeft size={16} />}>{t.back}</Button>
      <Group justify="space-between">
        <Title order={2} c="#b0163f">{t.title}</Title>
        {canManage && <Button color="#b0163f" leftSection={<IconPlus size={16} />} onClick={() => crud.openCreate()}>{t.add}</Button>}
      </Group>
      {crud.error && <Alert color="red" title={t.error}>
        <Button variant="light" size="compact-sm" color="red" onClick={() => void crud.refetch()}>{t.retry}</Button>
      </Alert>}
      <ResourceListPanel exportSource={{ rows: filtered, columns: ["code", ["name", "email"], "staffType", "role", "dept", "joinDate", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}
        filterTabs={{
          label: t.staffType,
          value: type === null ? "all" : "type:" + type,
          onChange: value => { setType(value.startsWith("type:") ? value.slice(5) : null); setPage(1); },
          items: [
            { value: "all", label: t.all, count: crud.rows.length },
            ...Array.from(typeCounts, ([name, count]) => ({
              value: "type:" + name, label: name === "-" ? t.unassigned : name, count,
            })),
          ],
        }}
      >

        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setSearch("");
            setDepartment(null);
            setStatus(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label={t.search}
              placeholder={t.searchHint}
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={event => { setSearch(event.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={t.department}
              placeholder={t.all}
              leftSection={<IconFilter size={16} />}
              clearable
              data={departments.map(value => ({ value, label: value === "-" ? t.unassigned : value }))}
              value={department}
              onChange={value => { setDepartment(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={t.status}
              placeholder={t.all}
              leftSection={<IconFilter size={16} />}
              clearable
              data={statuses.map(value => ({ value, label: statusLabels[value] ?? value }))}
              value={status}
              onChange={value => { setStatus(value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={800}>
          <Table verticalSpacing="md" highlightOnHover>
            <Table.Thead bg="#b0163f">
              <Table.Tr>
                <Table.Th data-export-select w={44}><ExportSelectAll ids={filtered.slice(offset, offset + pageSize).map(record => String(record.id))} /></Table.Th>
                {columns.map(key => {
                  const selected = sort.key === key;
                  const Icon = !selected ? IconSelector : sort.ascending ? IconChevronUp : IconChevronDown;
                  return <Table.Th key={key} c="white" aria-sort={selected ? sort.ascending ? "ascending" : "descending" : "none"}>
                    <UnstyledButton onClick={() => {
                      setSort({ key, ascending: selected ? !sort.ascending : true });
                      setPage(1);
                    }}>
                      <Group gap={4} wrap="nowrap"><Text fw={600} size="sm">{key === "dept" ? t.department : t[key]}</Text><Icon size={14} /></Group>
                    </UnstyledButton>
                  </Table.Th>;
                })}
                <Table.Th data-actions-column c="white">{t.actions}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {filtered.slice(offset, offset + pageSize).map(employee => {
                const href = `/dashboard/staff/list/${encodeURIComponent(employee.id)}`;
                return <Table.Tr key={employee.id}>
                  <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(employee.id)} /></Table.Td>
                  <Table.Td>{employee.code}</Table.Td>
                  <Table.Td>
                    <Text component={Link} href={href} fw={600} c="#b0163f" size="sm">{employee.name}</Text>
                    {employee.email !== "-" && <Text c="dimmed" size="xs">{employee.email}</Text>}
                  </Table.Td>
                  <Table.Td><Badge variant="light" color={typeColors[employee.staffType] ?? "blue"}>{employee.staffType === "-" ? t.unassigned : employee.staffType}</Badge></Table.Td>
                  <Table.Td>{employee.role}</Table.Td>
                  <Table.Td>{employee.dept}</Table.Td>
                  <Table.Td style={{ whiteSpace: "nowrap" }}>{employee.joinDate}</Table.Td>
                  <Table.Td><Badge variant="light" color={employee.status === "Active" ? "green" : "gray"}>{statusLabels[employee.status] ?? employee.status}</Badge></Table.Td>
                  <Table.Td>
                    <Group gap={6} wrap="nowrap">
                      <ActionIcon component={Link} href={href} variant="light" aria-label={t.view} title={t.view}><IconEye size={16} /></ActionIcon>
                      {canManage && <>
                        <ActionIcon variant="light" color="orange" aria-label={t.edit} title={t.edit} onClick={() => crud.openEdit(employee)}><IconEdit size={16} /></ActionIcon>
                        <ActionIcon variant="light" color="red" aria-label={t.remove} title={t.remove} onClick={() => crud.confirmDelete(employee)}><IconTrash size={16} /></ActionIcon>
                      </>}
                    </Group>
                  </Table.Td>
                </Table.Tr>;
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {crud.isLoading && <Group justify="center" p="md" role="status"><Loader size="sm" /><Text>{t.loading}</Text></Group>}
        {!crud.isLoading && !crud.error && !filtered.length && <Stack align="center" py="md" gap="xs">
          <Text c="dimmed">{crud.rows.length ? t.noMatches : t.empty}</Text>
          {!!crud.rows.length && <Button variant="subtle" onClick={clearFilters}>{t.clear}</Button>}
        </Stack>}
        {!!filtered.length && <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">{t.range(offset + 1, Math.min(offset + pageSize, filtered.length), filtered.length)}</Text>
          {pages > 1 && <Pagination value={currentPage} onChange={setPage} total={pages} color="#b0163f" radius="md" />}
        </Group>}
      </ResourceListPanel>
    </Stack>
  );
}
