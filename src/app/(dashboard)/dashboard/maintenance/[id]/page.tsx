"use client";

import Link from "next/link";
import { useState } from "react";
import { AssignedStaffList } from "@/components/maintenance/assigned-staff-list";
import type { StaffOption } from "@/lib/client/service-task-options";
import { TaskEditor } from "@/components/maintenance/task-editor";
import { useServiceAccess } from "@/components/maintenance/service-access";
import { useResourceItem, useResourceList } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useParams, useRouter } from "next/navigation";
import {
  Title,
  Text,
  Stack,
  Paper,
  Group,
  Button,
  Badge,
  Grid,
  Divider,
  ThemeIcon,
  ActionIcon,
  Timeline,
  Card,
  Avatar,
  Box,
  Table,
  Modal,
  Textarea
} from "@mantine/core";
import {
  IconArrowLeft,
  IconTool,
  IconUser,
  IconHome,
  IconCalendar,
  IconClock,
  IconCheck,
  IconMessage,
  IconAlertCircle,
  IconEye,
  IconExternalLink,
  IconPlus,
  IconClipboardList,
  IconX
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { ContactButton, useRecordActions } from "@/components/crud/record-actions";

export default function MaintenanceDetailPage() {
  const { canManage } = useServiceAccess();
  const params = useParams();
  const router = useRouter();
  const { lang } = useTranslation();
  const id = params.id as string;

  const t = {
    en: {
      back: "Back to Requests",
      print: "Print Ticket",
      requestId: "Request Details",
      status: "Status",
      priority: "Priority",
      category: "Category",
      unit: "Unit",
      date: "Request Date",
      description: "Description",
      resident: "Resident Information",
      timeline: "Activity Timeline",
      assignedTo: "Assigned To",
      notAssigned: "Not Assigned",
      actions: "Manage Request",
      approve: "Approve Request",
      complete: "Mark as Completed",
      reject: "Reject",
      tasksTitle: "Assigned Service Tasks",
      manageInTasks: "Manage All in Tasks",
      taskThCode: "Task ID",
      taskThService: "Service & Task",
      taskThAssigned: "Assigned Staff",
      taskThPriority: "Priority",
      taskThStatus: "Status",
      taskThAction: "Action",
    },
    mm: {
      back: "တောင်းဆိုချက်များသို့ ပြန်သွားရန်",
      print: "လက်မှတ်ထုတ်ရန်",
      requestId: "တောင်းဆိုမှုအသေးစိတ်",
      status: "အခြေအနေ",
      priority: "ဦးစားပေး",
      category: "အမျိုးအစား",
      unit: "အခန်း",
      date: "တောင်းဆိုသည့်ရက်စွဲ",
      description: "ဖော်ပြချက်",
      resident: "နေထိုင်သူအချက်အလက်",
      timeline: "လုပ်ဆောင်မှုမှတ်တမ်း",
      assignedTo: "တာဝန်ပေးထားသူ",
      notAssigned: "တာဝန်ပေးထားခြင်းမရှိသေးပါ",
      actions: "စီမံခန့်ခွဲရန်",
      approve: "အတည်ပြုရန်",
      complete: "ပြီးစီးကြောင်းသတ်မှတ်ရန်",
      reject: "ပယ်ဖျက်ရန်",
      tasksTitle: "တာဝန်ပေးအပ်ထားသော လုပ်ငန်းများ",
      manageInTasks: "လုပ်ငန်းအားလုံး စီမံရန်",
      taskThCode: "တာဝန်နံပါတ်",
      taskThService: "ဝန်ဆောင်မှု နှင့် အကြောင်းအရာ",
      taskThAssigned: "တာဝန်ပေးထားသူ",
      taskThPriority: "ဦးစားပေး",
      taskThStatus: "အခြေအနေ",
      taskThAction: "လုပ်ဆောင်ချက်",
    }
  }[lang === "mm" ? "mm" : "en"];

  const { data: found, isLoading } = useResourceItem("maintenance-requests", id);
  const { update, busy } = useRecordActions("maintenance-requests", id);
  const taskList = useResourceList("work-orders", { requestId: id });
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  if (isLoading) return <DetailLoader />;
  if (!found) return <Text ta="center" c="dimmed" py={80}>{lang === "mm" ? "မှတ်တမ်း မတွေ့ရှိပါ။" : "Record not found."}</Text>;
  const request: any = { ...found };
  const canCreateTask = canManage && !!request.approvedAt && !["Completed", "Cancelled", "Declined"].includes(request.status);
  const tasks: any[] = taskList.rows.length ? taskList.rows : (request.tasks ?? []);
  const assignedStaff = [...new Map<string, StaffOption>(tasks.flatMap(task =>
    (task.assignedStaffMembers ?? []).map((person: StaffOption) => [person.id, person] as const),
  )).values()];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "Urgent":
      case "High": return "red";
      case "Medium": return "orange";
      case "Low": return "blue";
      default: return "gray";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Completed":
      case "Done": return "green";
      case "In Progress": return "blue";
      case "Pending": return "yellow";
      case "Cancelled": return "gray";
      case "Declined": return "red";
      default: return "gray";
    }
  };

  return (
    <Stack gap="xl">
      <Group justify="space-between">
        <Button
          variant="subtle"
          color="gray"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => router.push("/dashboard/maintenance")}
        >
          {t.back}
        </Button>
      </Group>

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack gap="lg">
            {/* Request Overview Card */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Group justify="space-between" mb="xl">
                <Stack gap={0}>
                  <Title order={2} c="#b0163f">{t.requestId}: {request.code}</Title>
                  <Text size="sm" c="dimmed" mt={4}>{t.date}: {request.requestDateTime}</Text>
                </Stack>
                <Badge size="xl" variant="dot" color={getStatusColor(request.status)}>
                  {request.status === "Completed" ? "Done" : request.status === "Rework Requested" ? "Rework" : request.status}
                </Badge>
              </Group>

              <Grid gutter="lg">
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.category}</Text>
                  <Text fw={500}>{request.category}</Text>
                </Grid.Col>
                {request.imageFileName && <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{lang === "mm" ? "ဓာတ်ပုံဖိုင်အမည်" : "Image file name"}</Text>
                  <Text fw={500} style={{ overflowWrap: "anywhere" }}>{request.imageFileName}</Text>
                </Grid.Col>}
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.priority}</Text>
                  <Badge color={getPriorityColor(request.priority)} variant="light">
                    {request.priority}
                  </Badge>
                </Grid.Col>
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.unit}</Text>
                  <Group gap={4}>
                    <IconHome size={14} />
                    <Text fw={500}>{request.unit}</Text>
                  </Group>
                </Grid.Col>
                <Grid.Col span={12}>
                  <Grid gutter="lg">
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                      <Text size="sm" fw={600} c="dimmed">{t.assignedTo}</Text>
                      <AssignedStaffList staff={assignedStaff} emptyLabel={request.assignedStaff || t.notAssigned} />
                    </Grid.Col>
                    <Grid.Col span={{ base: 12, sm: 6 }}>
                      <Text size="sm" fw={600} c="dimmed">{t.description}</Text>
                      <Text size="sm" style={{ lineHeight: 1.6 }}>{request.description}</Text>
                    </Grid.Col>
                  </Grid>
                </Grid.Col>
              </Grid>
              {canManage && <>
                <Group gap="sm" justify="flex-end" mt="lg">
                  <Button color="green" radius="md" leftSection={<IconCheck size={16} />} disabled={!!request.approvedAt || ["Cancelled", "Declined"].includes(request.status)} style={!!request.approvedAt || ["Cancelled", "Declined"].includes(request.status) ? { backgroundColor: "var(--mantine-color-green-4)", color: "white", opacity: 0.7 } : undefined} loading={busy === "update"} onClick={() => update({ approve: true })}>{t.approve}</Button>
                  {request.category !== "VIP-Visitor" && <Button component={Link} href="/dashboard/maintenance/orders" color="var(--sidebar-blue)" radius="md" leftSection={<IconClipboardList size={16} />}>Assign Tasks</Button>}
                  <Button color="red" radius="md" leftSection={<IconX size={16} />} disabled={!!request.approvedAt || ["Cancelled", "Declined"].includes(request.status)} style={!!request.approvedAt || ["Cancelled", "Declined"].includes(request.status) ? { backgroundColor: "var(--mantine-color-red-4)", color: "white", opacity: 0.7 } : undefined} loading={busy === "Declined"} onClick={() => { setDeclineReason(""); setDeclineOpen(true); }}>{t.reject}</Button>
                </Group>
                <Modal
                  opened={declineOpen}
                  onClose={() => setDeclineOpen(false)}
                  title={lang === "mm" ? "တောင်းဆိုချက် ပယ်ဖျက်ရန်" : "Decline Service Request"}
                  centered
                >
                  <Stack gap="md">
                    <Text size="sm" c="dimmed">
                      {lang === "mm"
                        ? "နေထိုင်သူဆီ ပယ်ဖျက်ကြောင်း အသိပေးချက် ပို့ပေးပါမည်။"
                        : "The resident will be notified that this service request was declined."}
                    </Text>
                    <Textarea
                      label={lang === "mm" ? "အကြောင်းပြချက် (ရွေးချယ်နိုင်)" : "Reason (optional)"}
                      placeholder={lang === "mm" ? "ဥပမာ - ရှိပြီးသား တောင်းဆိုချက်နှင့် ထပ်နေပါသည်။" : "e.g. The request duplicates an existing repair ticket."}
                      minRows={3}
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.currentTarget.value)}
                    />
                    <Group justify="flex-end" gap="sm">
                      <Button variant="default" onClick={() => setDeclineOpen(false)}>
                        {lang === "mm" ? "မလုပ်တော့ပါ" : "Cancel"}
                      </Button>
                      <Button
                        color="red"
                        loading={busy === "Declined"}
                        onClick={async () => {
                          await update({ status: "Declined", declineReason: declineReason.trim() || undefined });
                          setDeclineOpen(false);
                        }}
                      >
                        {lang === "mm" ? "ပယ်ဖျက်မည်" : "Decline Request"}
                      </Button>
                    </Group>
                  </Stack>
                </Modal>
              </>}
            </Paper>

            {/* Assigned Service Tasks */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Group justify="space-between" mb="md">
                <Group gap="xs">
                  <Title order={4} c="#b0163f">{t.tasksTitle}</Title>
                  <Badge variant="light" color="blue" size="sm">{tasks.length}</Badge>
                </Group>
                <Group gap="xs">
                  {canCreateTask && <Button color="#b0163f" radius="md" leftSection={<IconPlus size={16} />} onClick={() => {
                    const query = new URLSearchParams({ request: id, mode: "create", returnTo: `/dashboard/maintenance/${id}` });
                    router.push(`/dashboard/maintenance/task-form?${query}`);
                  }}>
                    {lang === "mm" ? "လုပ်ငန်းတာဝန် ဖန်တီးရန်" : "Create Task"}
                  </Button>}
                {canManage && (
                  <Button
                    component={Link}
                    href="/dashboard/maintenance/orders"
                    variant="subtle"
                    size="xs"
                    rightSection={<IconExternalLink size={14} />}
                  >
                    {t.manageInTasks}
                  </Button>
                )}
                </Group>
              </Group>

              {tasks.length === 0 ? (
                <Text size="sm" c="dimmed" py="md" ta="center">
                  {request.approvedAt
                    ? (lang === "mm" ? "တာဝန်ပေးအပ်ထားသော လုပ်ငန်း မရှိသေးပါ။" : "No service tasks created yet.")
                    : (lang === "mm" ? "တာဝန်များ ဖန်တီးရန် တောင်းဆိုချက်ကို အတည်ပြုပါ။" : "Approve this request to generate service tasks.")}
                </Text>
              ) : (
                <Table.ScrollContainer minWidth={600}>
                  <Table verticalSpacing="sm" highlightOnHover>
                    <Table.Thead bg="#b0163f">
                      <Table.Tr>
                        <Table.Th c="white">{t.taskThCode}</Table.Th>
                        <Table.Th c="white">{t.taskThService}</Table.Th>
                        <Table.Th c="white">{t.taskThAssigned}</Table.Th>
                        <Table.Th c="white">{t.taskThPriority}</Table.Th>
                        <Table.Th c="white">{t.taskThStatus}</Table.Th>
                        <Table.Th data-actions-column c="white" ta="right">{t.taskThAction}</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {tasks.map((taskItem: any) => (
                        <Table.Tr key={taskItem.id}>
                          <Table.Td>
                            <Group gap="xs" wrap="nowrap">
                              <ThemeIcon size="sm" variant="light" color={getPriorityColor(taskItem.priority)} radius="sm">
                                <IconTool size={14} />
                              </ThemeIcon>
                              <Text fw={600} size="sm">{taskItem.code}</Text>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" fw={500}>{taskItem.category}</Text>
                            {taskItem.task && (
                              <Text size="xs" c="dimmed" lineClamp={1} maw={260}>
                                {taskItem.task}
                              </Text>
                            )}
                          </Table.Td>
                          <Table.Td>
                            <AssignedStaffList staff={taskItem.assignedStaffMembers ?? []} emptyLabel={taskItem.technicianId ? taskItem.technician : t.notAssigned} />
                            {taskItem.department && <Text size="xs" c="dimmed">{taskItem.department}</Text>}
                          </Table.Td>
                          <Table.Td>
                            <Badge color={getPriorityColor(taskItem.priority)} variant="light" size="sm">
                              {taskItem.priority}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Badge variant="dot" color={getStatusColor(taskItem.status)} size="sm">
                              {taskItem.status}
                            </Badge>
                          </Table.Td>
                          <Table.Td ta="right">
                            {canManage && request.status === "Rework Requested" && taskItem.followUpOfId && taskItem.status === "Pending" && taskItem.assignedTo === "Unassigned" && (
                              <Button size="xs" variant="light" mr="xs" component={Link} href={`/dashboard/maintenance/task-form?${new URLSearchParams({ task: taskItem.id, mode: "edit", returnTo: `/dashboard/maintenance/${id}` })}`}>
                                {lang === "mm" ? "တာဝန်ပေးရန်" : "Assign rework"}
                              </Button>
                            )}
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              component={Link}
                              href={`/dashboard/maintenance/orders/${taskItem.id}`}
                              title={lang === "mm" ? "အသေးစိတ် ကြည့်ရန်" : "View task details"}
                            >
                              <IconEye size={16} />
                            </ActionIcon>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              )}
            </Paper>

          </Stack>
        </Grid.Col>

        {/* Right Column: Resident & Manage Cards */}
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Stack gap="lg">
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Title order={4} mb="xl">{t.resident}</Title>
              <Group>
                <Avatar size="lg" radius="xl" color="blue">
                  {request.residentName.charAt(0)}
                </Avatar>
                <Box>
                  <Text fw={700}>{request.residentName}</Text>
                  <Text size="sm" c="dimmed">{request.residentPhone}</Text>
                </Box>
              </Group>
              <ContactButton variant="light" fullWidth mt="xl" leftSection={<IconMessage size={16} />} phone={request.residentPhone}>
                Contact Resident
              </ContactButton>
            </Paper>

            {/* Activity Timeline Card */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Title order={4} mb="xl">{t.timeline}</Title>
              <Timeline active={3} bulletSize={24} lineWidth={2}>
                {request.history.map((item: any, index: number) => (
                  <Timeline.Item
                    key={index}
                    bullet={item.status === 'completed' ? <IconCheck size={12} /> : item.status === 'active' ? <IconClock size={12} /> : <IconAlertCircle size={12} />}
                    title={item.title}
                  >
                    <Text size="sm" mt={4}>{item.description}</Text>
                    <Text size="xs" c="dimmed" mt={4}>{item.date}</Text>
                  </Timeline.Item>
                ))}
              </Timeline>
            </Paper>

          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
