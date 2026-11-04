"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { useServiceAccess } from "./service-access";
import { useState } from "react";
import Link from "next/link";
import {
  Alert, Badge, Button, Group, Loader, Modal, Paper, Select, SimpleGrid,
  Stack, Table, Text, Textarea, TextInput, Title, UnstyledButton,
  ActionIcon, ThemeIcon, Pagination, Box, Center
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import {
  IconPlus, IconSearch, IconEye, IconEdit, IconSelector,
  IconChevronUp, IconChevronDown, IconTool
} from "@tabler/icons-react";

const TYPES = ["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Cleaning", "Laundry", "Other"];
type Draft = { requestId: string; task: string; location: string; category: string; priority: string; status: string; staffId: string | null; technicianId: string | null; department: string; followUpOfId: string | null; complaintReason: string };

export function TaskManagement({ requestId }: { requestId?: string }) {
  const { canManage } = useServiceAccess();
  const qc = useQueryClient();
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const list = useResourceList("work-orders", requestId ? { requestId } : undefined);
  const requests = useResourceList("maintenance-requests");
  const options = useQuery({ queryKey: ["service-task-options"], queryFn: () => api<{ staff: { id: string; name: string; position: string | null; department: string | null }[]; technicians: { id: string; name: string; specialty: string }[] }>("/api/service-tasks/options"), enabled: canManage });
  const { create, update } = useResourceMutations("work-orders");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string | null>(requestId ? null : "Pending");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" } | null>(null);
  const [activePage, setPage] = useState(1);
  const itemsPerPage = 5;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<ResourceRow | null>(null);
  const approved = requests.rows.filter(r => r.approvedAt && r.status !== "Cancelled");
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
          <Icon size={14} stroke={1.5} style={{ color: sorted ? "#014F86" : "gray" }} />
        </UnstyledButton>
      </Table.Th>
    );
  };

  const getRequestCode = (row: ResourceRow) => {
    return row.requestCode || requests.rows.find(req => req.id === row.requestId)?.code || (row.requestId ? String(row.requestId) : "");
  };

  const filteredRows = list.rows.filter(r => {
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

  const open = (row?: ResourceRow, followUp = false, parentRequestId = requestId) => {
    setEditing(row && !followUp ? row : null);
    const parent = requests.rows.find(r => r.id === (row?.requestId ?? parentRequestId));
    setDraft({
      requestId: row?.requestId ?? parentRequestId ?? "", task: row?.task ?? "",
      location: row?.location ?? parent?.unit ?? "", category: row?.category ?? parent?.categories?.[0] ?? "Other",
      priority: row?.priority ?? parent?.priority ?? "Medium",
      status: row?.status ?? "Pending",
      staffId: followUp ? null : row?.staffId ?? null, technicianId: followUp ? null : row?.technicianId ?? null,
      department: followUp ? "" : row?.department ?? "", followUpOfId: followUp ? row!.id : null, complaintReason: ""
    });
  };

  const save = async () => {
    if (!draft) return;
    try {
      const saved = editing
        ? await update.mutateAsync({
            id: editing.id,
            values: {
              task: draft.task,
              location: draft.location,
              category: draft.category,
              priority: draft.priority,
              status: draft.status || editing.status || "Pending",
              staffId: draft.staffId,
              technicianId: draft.technicianId,
              department: draft.department || null
            }
          })
        : await create.mutateAsync({ ...draft, department: draft.department || null });
      setDraft(null);
      notifications.show({ color: "green", message: mm ? "လုပ်ငန်းတာဝန် သိမ်းပြီးပါပြီ" : "Task saved" });
    } catch (err) { notifications.show({ color: "red", message: (err as Error).message }); }
  };

  const categories = Array.from(new Set(list.rows.map(r => r.category).filter(Boolean)));

  const statusColor = (s: string) =>
    s === "Completed" || s === "Done" ? "green" : s === "In Progress" ? "blue" : s === "Cancelled" ? "gray" : "yellow";

  const priorityColor = (p: string) =>
    p === "High" ? "red" : p === "Medium" ? "orange" : "blue";

  const rows = sortedRows.map((row) => (
    <Table.Tr key={row.id}>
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
        <Text size="sm" c="dimmed">{row.createdAt}</Text>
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
            <ActionIcon variant="subtle" color="blue" onClick={() => open(row)}>
              <IconEdit size={16} />
            </ActionIcon>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl" p="md">
      {/* Modal: create / edit task */}
      <Modal
        opened={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.followUpOfId ? (mm ? "တိုင်ကြားမှု / ထပ်တာဝန်ပေးရန်" : "Complaint / Follow-up assignment") : editing ? `${mm ? "လုပ်ငန်းတာဝန် ပြင်ဆင်ရန်" : "Edit Task"}${editing.code ? ` · ${editing.code}` : ""}` : (mm ? "တာဝန်အသစ်ပေးရန်" : "New task")}
        size="lg"
      >
        {draft && (
          <form onSubmit={e => { e.preventDefault(); void save(); }}>
            <Stack>
              <Select label="Approved request" required={!editing} placeholder={editing && !draft.requestId ? "Standalone work order" : undefined} searchable disabled={!!editing || !!requestId || !!draft.followUpOfId} value={draft.requestId || null}
                data={approved.filter(r => r.status !== "Completed" || r.id === draft.requestId && !!draft.followUpOfId).map(r => ({ value: r.id, label: `${r.code} · ${r.unit} · ${r.category}` }))}
                onChange={v => { const r = approved.find(r => r.id === v); setDraft({ ...draft, requestId: v ?? "", location: r?.unit ?? "", category: r?.categories?.[0] ?? "Other", priority: r?.priority ?? "Medium" }); }} />
              <TextInput label="Task" required value={draft.task} onChange={e => setDraft({ ...draft, task: e.currentTarget.value })} />
              <Group grow>
                <Select label="Service type" required data={[...new Set([...TYPES, draft.category])]} value={draft.category} onChange={v => setDraft({ ...draft, category: v ?? "Other" })} />
                <Select label="Priority" data={["Low", "Medium", "High", "Urgent"]} value={draft.priority} onChange={v => setDraft({ ...draft, priority: v ?? "Medium" })} />
              </Group>
              {editing && (
                <Select
                  label={mm ? "အခြေအနေ" : "Status"}
                  required
                  data={["Pending", "In Progress", "Completed", "Cancelled"]}
                  value={draft.status}
                  onChange={v => setDraft({ ...draft, status: v ?? "Pending" })}
                />
              )}
              <TextInput label="Location" required value={draft.location} onChange={e => setDraft({ ...draft, location: e.currentTarget.value })} />
              <Select label="Assigned Staff (Employee / Manager)" searchable clearable value={draft.staffId}
                data={(options.data?.staff ?? []).map(r => ({ value: r.id, label: [r.name, r.position].filter(Boolean).join(" · ") }))}
                onChange={v => setDraft({ ...draft, staffId: v })} />
              <Select label="Assigned Technician" searchable clearable value={draft.technicianId}
                data={(options.data?.technicians ?? []).map(r => ({ value: r.id, label: `${r.name} · ${r.specialty}` }))}
                onChange={v => setDraft({ ...draft, technicianId: v })} />
              {draft.followUpOfId && <Textarea label="Customer complaint / Reassignment reason" required minRows={3} value={draft.complaintReason} onChange={e => setDraft({ ...draft, complaintReason: e.currentTarget.value })} />}
              <Button type="submit" loading={create.isPending || update.isPending}
                disabled={!draft.requestId && !editing || !draft.task.trim() || !draft.location.trim() || !!draft.followUpOfId && !draft.complaintReason.trim()}>
                {mm ? "သိမ်းရန်" : "Save task"}
              </Button>
            </Stack>
          </form>
        )}
      </Modal>

      {/* Page Header */}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} fz={28} fw={700} c="#014F86">
            {mm ? "လုပ်ငန်းတာဝန်ပေးရန်" : "Assign Tasks"}
          </Title>
          <Text c="dimmed" size="sm">
            {mm ? "အတည်ပြုထားသော request တစ်ခုတွင် တာဝန်အများအပြား ပေးနိုင်ပါသည်။" : "Assign services separately. Every complaint and follow-up retains its original task."}
          </Text>
        </Stack>
        {canManage && (
          <Button leftSection={<IconPlus size={16} />} color="#014F86" radius="md" onClick={() => open()}>
            {mm ? "တာဝန်အသစ်ပေးရန်" : "New Task"}
          </Button>
        )}
      </Group>

      {requestId && !currentRequest?.approvedAt && (
        <Alert color="yellow">{mm ? "တာဝန်မပေးမီ request ကို အတည်ပြုပါ။" : "Approve this request to create its pending service tasks."}</Alert>
      )}
      {options.error && <Alert color="red">{options.error.message}</Alert>}
      {list.error && <Alert color="red">{list.error.message}</Alert>}

      {/* Table Card */}
      <Paper p="md" radius="md" withBorder shadow="sm">
        {/* Filter Bar */}
        <Box bg="#f8f9fa" p="md" mb="md" style={{ borderRadius: "8px" }}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>Search Task</Text>}
              placeholder={mm ? "လုပ်ငန်း ရှာရန်…" : "Search request, service, person…"}
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={e => setSearch(e.currentTarget.value)}
              styles={{ input: { backgroundColor: "white" } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Category</Text>}
              placeholder="Select Category"
              data={categories}
              clearable
              value={categoryFilter}
              onChange={setCategoryFilter}
              styles={{ input: { backgroundColor: "white" } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={["Pending", "In Progress", "Completed", "Cancelled"]}
              clearable
              value={status}
              onChange={setStatus}
              styles={{ input: { backgroundColor: "white" } }}
            />
          </SimpleGrid>
        </Box>

        {/* Table */}
        {list.isLoading ? (
          <Group justify="center" py="xl"><Loader size="sm" /></Group>
        ) : (
          <>
            <Table.ScrollContainer minWidth={1000} mt="sm">
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead bg="#014F86">
                  <Table.Tr>
                    <Th sortKey="code">{mm ? "တာဝန်နံပါတ် (Task ID)" : "Task ID"}</Th>
                    <Th sortKey="requestCode">{mm ? "တောင်းဆိုမှုနံပါတ် (Request ID)" : "Request ID"}</Th>
                    <Th sortKey="category">{mm ? "ဝန်ဆောင်မှု / တည်နေရာ" : "Service / Location"}</Th>
                    <Th sortKey="assignedTo">{mm ? "တာဝန်ပေးထားသောဝန်ထမ်း" : "Assigned Staff"}</Th>
                    <Th sortKey="priority">{mm ? "ဦးစားပေး" : "Priority"}</Th>
                    <Th sortKey="status">{mm ? "အခြေအနေ" : "Status"}</Th>
                    <Th sortKey="createdAt">{mm ? "ရက်စွဲ" : "Date"}</Th>
                    <Th nonsortable>{mm ? "လုပ်ဆောင်ချက်" : "Actions"}</Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {rows.length > 0
                    ? rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)
                    : (
                      <Table.Tr>
                        <Table.Td colSpan={8}>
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
              <Pagination total={Math.ceil(filteredRows.length / itemsPerPage)} value={activePage} onChange={setPage} color="#014F86" />
            </Group>
          </>
        )}
      </Paper>
    </Stack>
  );
}
