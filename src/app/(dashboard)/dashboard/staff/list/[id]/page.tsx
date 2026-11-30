"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Alert, Badge, Box, Button, Group, Loader, Paper, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { IconArrowLeft, IconEdit, IconPlus } from "@tabler/icons-react";
import { ResourceFormModal } from "@/components/crud/resource-form-modal";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useEmployeeAccess } from "@/components/staff/employee-access";
import { useTranslation } from "@/hooks/useTranslation";
import { ApiError } from "@/lib/client/api";
import { useResourceItem, useResourceList } from "@/lib/client/use-resource";

type HistoryResource = "attendance" | "shifts";

const statusLabels: Record<string, string> = {
  Active: "လုပ်ကိုင်ဆဲ", Inactive: "ရပ်နားထားသည်", Resigned: "နုတ်ထွက်ပြီး",
  Present: "တက်ရောက်သည်", Late: "နောက်ကျသည်", Absent: "ပျက်ကွက်သည်", "On Leave": "ခွင့်ယူထားသည်",
  Scheduled: "စီစဉ်ထားသည်", "In Progress": "လုပ်ဆောင်ဆဲ", Completed: "ပြီးစီးသည်", Missed: "ပျက်ကွက်သည်",
};

function EmployeeHistory({ staffId, resource }: { staffId: string; resource: HistoryResource }) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const { canManage } = useEmployeeAccess();
  const [adding, setAdding] = useState(false);
  const history = useResourceList(resource, { staffId, take: "10" });
  const attendance = resource === "attendance";
  const title = attendance ? (mm ? "တက်ရောက်မှုမှတ်တမ်း" : "Attendance") : (mm ? "အလုပ်ချိန်ဇယား" : "Shifts");
  const addLabel = attendance ? (mm ? "တက်ရောက်မှု မှတ်တမ်းတင်ရန်" : "Record attendance") : (mm ? "အလုပ်ချိန် သတ်မှတ်ရန်" : "Schedule shift");

  return (
    <Paper p="lg" radius="md" withBorder>
      <Group justify="space-between" mb="md">
        <Box>
          <Title order={3} size="h4">{title}</Title>
          <Text size="xs" c="dimmed">{mm ? "ရက်စွဲအလိုက် နောက်ဆုံး ၁၀ ခု" : "Latest 10 by date"}</Text>
        </Box>
        {canManage && <Button variant="light" size="xs" leftSection={<IconPlus size={15} />} onClick={() => setAdding(true)}>{addLabel}</Button>}
      </Group>
      {history.isPending ? <Loader size="sm" /> : history.isError ? (
        <Alert color="red">
          {mm ? "မှတ်တမ်းများ ရယူ၍မရပါ။" : "Could not load these records."}
          <Button variant="subtle" size="xs" onClick={() => void history.refetch()}>{mm ? "ပြန်လည်ရယူရန်" : "Retry"}</Button>
        </Alert>
      ) : history.rows.length === 0 ? (
        <Text c="dimmed" size="sm">{mm ? "မှတ်တမ်း မရှိသေးပါ။" : "No records yet."}</Text>
      ) : (
        <Table.ScrollContainer minWidth={300}>
          <Table verticalSpacing="xs">
            <Table.Thead><Table.Tr>
              <Table.Th>{mm ? "ရက်စွဲ" : "Date"}</Table.Th>
              <Table.Th>{attendance ? (mm ? "ဝင်ချိန် – ထွက်ချိန်" : "Check-in – check-out") : (mm ? "အလုပ်ချိန်" : "Shift time")}</Table.Th>
              <Table.Th>{mm ? "အခြေအနေ" : "Status"}</Table.Th>
            </Table.Tr></Table.Thead>
            <Table.Tbody>{history.rows.map(row => (
              <Table.Tr key={row.id}>
                <Table.Td>{row.date}</Table.Td>
                <Table.Td>{attendance ? row.time : row.shiftTime}</Table.Td>
                <Table.Td>{mm ? statusLabels[row.status] ?? row.status : row.status}</Table.Td>
              </Table.Tr>
            ))}</Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {canManage && adding && <ResourceFormModal resource={resource} opened onClose={() => setAdding(false)} overrides={{ staffId }} lockOverrides />}
    </Paper>
  );
}

export default function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { canManage } = useEmployeeAccess();
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const profile = useResourceItem("staff", id);
  const [editing, setEditing] = useState(false);
  const employee = profile.data;
  const back = (
    <Button component={Link} href="/dashboard/staff/list" variant="subtle" color="gray" w="fit-content" leftSection={<IconArrowLeft size={16} />}>
      {mm ? "ဝန်ထမ်းစာရင်းသို့" : "Employee directory"}
    </Button>
  );

  if (profile.isPending) return <DetailLoader />;
  if (profile.isError || !employee) {
    const status = profile.error instanceof ApiError ? profile.error.status : null;
    const messages: Record<number, string> = {
      403: mm ? "ဤဝန်ထမ်းကိုယ်ရေးဖိုင်ကို ကြည့်ရှုခွင့် မရှိပါ။" : "You do not have access to this employee.",
      404: mm ? "ဝန်ထမ်းကို ရှာမတွေ့ပါ။" : "Employee not found.",
    };
    return <Stack>{back}<Alert color="red">
      {messages[status ?? 0] ?? (mm ? "ဝန်ထမ်းကိုယ်ရေးဖိုင် ရယူ၍မရပါ။" : "Could not load the employee profile.")}
      {status !== 404 && status !== 403 && <Button variant="subtle" size="xs" onClick={() => void profile.refetch()}>{mm ? "ပြန်လည်ရယူရန်" : "Retry"}</Button>}
    </Alert></Stack>;
  }

  const details = [
    [mm ? "ဝန်ထမ်းအမှတ်" : "Employee ID", employee.code],
    [mm ? "ဌာန" : "Department", employee.dept],
    [mm ? "ရာထူး" : "Position", employee.role],
    [mm ? "ဝန်ထမ်းအမျိုးအစား" : "Employee type", employee.staffType],
    [mm ? "အလုပ်စဝင်သည့်နေ့" : "Join date", employee.joinDate],
    [mm ? "ဖုန်း" : "Phone", employee.phone],
    [mm ? "အီးမေးလ်" : "Email", employee.email],
    [mm ? "မိုဘိုင်းအကောင့်" : "Mobile access", mm
      ? (employee.mobileAccess === "Enabled" ? "ဖွင့်ထားသည်" : "မသတ်မှတ်ရသေး")
      : employee.mobileAccess],
  ];

  return (
    <Stack gap="lg">
      {back}
      <Paper p="lg" radius="md" withBorder>
        <Group justify="space-between" mb="lg">
          <Group>
            <Title order={2} c="#014F86">{employee.name}</Title>
            <Badge variant="light" color={employee.status === "Active" ? "green" : "gray"}>{mm ? statusLabels[employee.status] ?? employee.status : employee.status}</Badge>
          </Group>
          {canManage && <Button variant="light" leftSection={<IconEdit size={16} />} onClick={() => setEditing(true)}>{mm ? "ကိုယ်ရေးဖိုင် ပြင်ဆင်ရန်" : "Edit profile"}</Button>}
        </Group>
        <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="md">
          {details.map(([label, value]) => <Box key={label}>
            <Text c="dimmed" size="xs">{label}</Text>
            <Text size="sm" fw={500} style={{ overflowWrap: "anywhere" }}>{value || "—"}</Text>
          </Box>)}
        </SimpleGrid>
      </Paper>
      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
        <EmployeeHistory key={employee.id + "-attendance"} staffId={employee.id} resource="attendance" />
        <EmployeeHistory key={employee.id + "-shifts"} staffId={employee.id} resource="shifts" />
      </SimpleGrid>
      {canManage && editing && <ResourceFormModal resource="staff" row={employee} opened onClose={() => setEditing(false)} />}
    </Stack>
  );
}
