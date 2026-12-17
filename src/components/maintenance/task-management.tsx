"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { TaskEditor } from "./task-editor";
import { useServiceAccess } from "./service-access";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Alert, Badge, Button, Group, Loader, Paper, Select, SimpleGrid,
  Stack, Table, Text, TextInput, Title, UnstyledButton,
  ActionIcon, ThemeIcon, Pagination, Box, Center
} from "@mantine/core";
import { useResourceList, type ResourceRow } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import {
  IconPlus, IconSearch, IconEye, IconEdit, IconSelector,
  IconChevronUp, IconChevronDown, IconTool
} from "@tabler/icons-react";

export function TaskManagement({ requestId }: { requestId?: string }) {
  const { canManage } = useServiceAccess();
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const list = useResourceList("work-orders", requestId ? { requestId } : undefined);
  const requests = useResourceList("maintenance-requests");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string | null>(requestId ? null : "Pending");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" } | null>(null);
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = 5;
  const router = useRouter();
  const pathname = usePathname();
  const openEditor = (task?: ResourceRow) => {
    const query = new URLSearchParams({ returnTo: pathname + window.location.search, mode: task ? "edit" : "create" });
    if (task) query.set("task", task.id);
    else if (requestId) query.set("request", requestId);
    router.push(`/dashboard/maintenance/task-form?${query}`);
  };
  const currentRequest = requests.rows.find(r => r.id === requestId);

  const handleSort = (key: string) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") direction = "desc";
    setSortConfig({ key, direction });
  };

  const Th = ({ children, sortKey, nonsortable }: { children: React.ReactNode; sortKey?: string; nonsortable?: boolean }) => {
    if (nonsortable || !sortKey) {
      return (
        <Table.Th c="white" style={{ padding: "8px" }}>
          <Text fw={600} size="sm">{children}</Text>
        </Table.Th>
      );
    }
    const sorted = sortConfig?.key === sortKey;
    const Icon = sorted ? (sortConfig?.direction === "desc" ? IconChevronUp : IconChevronDown) : IconSelector;
    return (
      <Table.Th c="white">
        <UnstyledButton onClick={() => handleSort(sortKey)} style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%", padding: "8px" }}>
          <Text fw={600} size="sm">{children}</Text>
          <Icon size={14} stroke={1.5} style={{ color: sorted ? "#b0163f" : "gray" }} />
        </UnstyledButton>
      </Table.Th>
    );
  };

  const getRequestCode = (row: ResourceRow) => {
    return row.requestCode || requests.rows.find(req => req.id === row.requestId)?.code || (row.requestId ? String(row.requestId) : "");
  };

  const filteredRows = list.rows.filter(r => {
    if (!dateRange.matches(r.createdAt)) return false;
    const reqCode = getRequestCode(r);
    return (!status || r.status === status) &&
      (!categoryFilter || r.category === categoryFilter) &&
      [r.code, reqCode, r.task, r.category, r.assignedTo, r.location].join(" ").toLowerCase().includes(search.toLowerCase());
  });

  const sortedRows = [...filteredRows].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    let valA = a[key as keyof typeof a];
    let valB = b[key as keyof typeof b];
    if (key === "requestCode") {
      valA = getRequestCode(a);
      valB = getRequestCode(b);
    }
    if (valA < valB) return direction === "asc" ? -1 : 1;
    if (valA > valB) return direction === "asc" ? 1 : -1;
    return 0;
  });

  const categories = Array.from(new Set(list.rows.map(r => r.category).filter(Boolean)));

  const statusColor = (s: string) =>
    s === "Completed" || s === "Done" ? "green" : s === "In Progress" ? "blue" : s === "Cancelled" ? "gray" : "yellow";

  const priorityColor = (p: string) =>
    p === "High" ? "red" : p === "Medium" ? "orange" : "blue";

  const rows = sortedRows.map((row) => (
    <Table.Tr key={row.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(row.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="sm" variant="light" color={priorityColor(row.priority)}>
            <IconTool size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500}>{row.code}</Text>
        </Group>
      </Table.Td>
      <Table.Td>
        {row.requestId ? (
          <Text
            component={Link}
            href={`/dashboard/maintenance/${row.requestId}`}
            size="sm"
            fw={600}
            c="blue"
            td="underline"
          >
            {getRequestCode(row)}
          </Text>
        ) : (
          <Text size="sm" c="dimmed">—</Text>
        )}
      </Table.Td>
      <Table.Td>
        <Text size="sm">{row.category}</Text>
        <Text size="xs" c="dimmed">{row.location}</Text>
      </Table.Td>
      <Table.Td>
        <Text size="sm">{row.assignedTo || "Unassigned"}</Text>
        {row.department && <Text size="xs" c="dimmed">{row.department}</Text>}
      </Table.Td>
      <Table.Td>
        <Badge variant="light" color={priorityColor(row.priority)}>
          {row.priority}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Badge variant="dot" color={statusColor(row.status)}>
          {row.status === "Completed" ? "Done" : row.status}
        </Badge>
        {row.followUpOfId && (
          <Badge size="xs" color="grape" variant="light" mt={4} display="block">
            Follow-up
          </Badge>
        )}
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{row.createdAt}</Text>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon 
            variant="subtle" 
            color="gray" 
            component={Link} 
            href={`/dashboard/maintenance/orders/${row.id}`}
          >
            <IconEye size={16} />
          </ActionIcon>
          {canManage && (
            <ActionIcon variant="subtle" color="blue" onClick={() => openEditor(row)}>
              <IconEdit size={16} />
            </ActionIcon>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {/* Page Header */}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} fz={28} fw={700} c="#b0163f">
            {mm ? "လုပ်ငန်းတာဝန်ပေးရန်" : "Assign Tasks"}
          </Title>
          <Text c="dimmed" size="sm">
            {mm ? "အတည်ပြုထားသော request တစ်ခုတွင် တာဝန်အများအပြား ပေးနိုင်ပါသည်။" : "Assign services separately. Every complaint and follow-up retains its original task."}
          </Text>
        </Stack>
        {canManage && (
          <Button leftSection={<IconPlus size={16} />} color="#b0163f" radius="md" disabled={!!requestId && (!currentRequest?.approvedAt || ["Completed", "Cancelled"].includes(currentRequest.status))} onClick={() => openEditor()}>
            {mm ? "တာဝန်အသစ်ပေးရန်" : "New Task"}
          </Button>
        )}
      </Group>

      {requestId && !currentRequest?.approvedAt && (
        <Alert color="yellow">{mm ? "တာဝန်မပေးမီ request ကို အတည်ပြုပါ။" : "Approve this request to create its pending service tasks."}</Alert>
      )}
      {list.error && <Alert color="red">{list.error.message}</Alert>}

      {/* Table Card */}
      <ResourceListPanel exportSource={{ rows: sortedRows, columns: ["code", "requestId", ["category", "location"], ["assignedTo", "department"], "priority", "status", "createdAt"] }}
        title={mm ? "လုပ်ငန်းတာဝန်များ" : "Tasks"} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        {/* Filter Bar */}
        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setSearch("");
            setCategoryFilter(null);
            setStatus(requestId ? null : "Pending");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>Search Task</Text>}
              placeholder={mm ? "လုပ်ငန်း ရှာရန်…" : "Search request, service, person…"}
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={e => { setSearch(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: "white" } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Category</Text>}
              placeholder="Select Category"
              data={categories}
              clearable
              value={categoryFilter}
              onChange={(value) => { setCategoryFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: "white" } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={["Pending", "In Progress", "Completed", "Cancelled"]}
              clearable
              value={status}
              onChange={(value) => { setStatus(value); setPage(1); }}
              styles={{ input: { backgroundColor: "white" } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        {/* Table */}
        {list.isLoading ? (
          <Group justify="center" py="xl"><Loader size="sm" /></Group>
        ) : (
          <>
            <Table.ScrollContainer minWidth={1000} mt="sm">
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead bg="#b0163f">
                  <Table.Tr>
                    <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedRows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
                    <Th sortKey="code">{mm ? "တာဝန်နံပါတ် (Task ID)" : "Task ID"}</Th>
                    <Th sortKey="requestCode">{mm ? "တောင်းဆိုမှုနံပါတ် (Request ID)" : "Request ID"}</Th>
                    <Th sortKey="category">{mm ? "ဝန်ဆောင်မှု / တည်နေရာ" : "Service / Location"}</Th>
                    <Th sortKey="assignedTo">{mm ? "တာဝန်ပေးထားသောဝန်ထမ်း" : "Assigned Staff"}</Th>
                    <Th sortKey="priority">{mm ? "ဦးစားပေး" : "Priority"}</Th>
                    <Th sortKey="status">{mm ? "အခြေအနေ" : "Status"}</Th>
                    <Th sortKey="createdAt">{mm ? "ရက်စွဲ" : "Date"}</Th>
                    <Table.Th data-actions-column c="white">{mm ? "လုပ်ဆောင်ချက်" : "Actions"}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {rows.length > 0
                    ? rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)
                    : (
                      <Table.Tr>
                        <Table.Td colSpan={9}>
                          <Text ta="center" c="dimmed" py="xl">
                            {mm ? "ဤအခြေအနေတွင် လုပ်ငန်းမရှိပါ။" : "No tasks found. Try clearing the filters."}
                          </Text>
                        </Table.Td>
                      </Table.Tr>
                    )
                  }
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>

            <Group justify="space-between" mt="md">
              <Text size="sm" c="dimmed">
                Showing {filteredRows.length > 0 ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, filteredRows.length)} of {filteredRows.length} entries
              </Text>
              <Pagination total={Math.max(1, Math.ceil(filteredRows.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
            </Group>
          </>
        )}
      </ResourceListPanel>
    </Stack>
  );
}
