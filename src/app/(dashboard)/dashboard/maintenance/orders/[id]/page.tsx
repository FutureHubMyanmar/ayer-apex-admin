"use client";

import Link from "next/link";
import { AssignedStaffList } from "@/components/maintenance/assigned-staff-list";
import { TaskEditor } from "@/components/maintenance/task-editor";
import { useServiceAccess } from "@/components/maintenance/service-access";
import { useResourceItem, useResourceMutations } from "@/lib/client/use-resource";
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
  Avatar, 
  Box,
  Select,
  Loader
} from "@mantine/core";
import { 
  IconArrowLeft, 
  IconPrinter, 
  IconUser, 
  IconHome, 
  IconClock, 
  IconCheck, 
  IconMessage, 
  IconAlertCircle,
  IconExternalLink,
  IconPlus
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { ContactButton } from "@/components/crud/record-actions";
import { notifications } from "@mantine/notifications";
import { useState } from "react";

export default function TaskDetailPage() {
  const { canManage } = useServiceAccess();
  const params = useParams();
  const router = useRouter();
  const { lang } = useTranslation();
  const id = params.id as string;
  const { update } = useResourceMutations("work-orders");
  const [editor, setEditor] = useState<"edit" | "create" | "follow-up" | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const t = {
    en: {
      back: "Back to Assign Tasks",
      print: "Print Ticket",
      taskId: "Task Details",
      status: "Status",
      priority: "Priority",
      serviceType: "Service Type",
      location: "Location / Unit",
      date: "Created Date",
      description: "Task Description",
      relatedRequest: "Related Maintenance Request",
      resident: "Resident Information",
      timeline: "Activity Timeline",
      assignedTo: "Assigned Staff",
      notAssigned: "Not Assigned",
      actions: "Manage Task",
      changeStatus: "Change Status",
      viewRequest: "View Full Request",
      followUp: "Follow-up Task of",
      complaintReason: "Customer Complaint / Reassignment Reason",
    },
    mm: {
      back: "လုပ်ငန်းတာဝန်များသို့ ပြန်သွားရန်",
      print: "လက်မှတ်ထုတ်ရန်",
      taskId: "လုပ်ငန်းတာဝန် အသေးစိတ်",
      status: "အခြေအနေ",
      priority: "ဦးစားပေး",
      serviceType: "ဝန်ဆောင်မှု အမျိုးအစား",
      location: "တည်နေရာ / အခန်း",
      date: "ဖန်တီးသည့် ရက်စွဲ",
      description: "လုပ်ငန်း အကြောင်းအရာ",
      relatedRequest: "ဆက်စပ် ပြုပြင်ထိန်းသိမ်းမှု တောင်းဆိုချက်",
      resident: "နေထိုင်သူ အချက်အလက်",
      timeline: "လုပ်ဆောင်မှု မှတ်တမ်း",
      assignedTo: "တာဝန်ပေးထားသူ",
      notAssigned: "တာဝန်ပေးထားခြင်း မရှိသေးပါ",
      actions: "လုပ်ငန်း စီမံခန့်ခွဲရန်",
      changeStatus: "အခြေအနေ ပြောင်းရန်",
      viewRequest: "တောင်းဆိုမှု အသေးစိတ် ကြည့်ရန်",
      followUp: "ဆက်လက်ဆောင်ရွက်သော လုပ်ငန်း",
      complaintReason: "တိုင်ကြားမှု / ထပ်မံတာဝန်ပေးရသည့် အကြောင်းရင်း",
    }
  }[lang === "mm" ? "mm" : "en"];

  const { data: foundTask, isLoading: loadingTask } = useResourceItem("work-orders", id);
  const task: any = foundTask ? { ...foundTask } : null;

  const { data: foundRequest, isLoading: loadingRequest } = useResourceItem(
    "maintenance-requests",
    task?.requestId || undefined
  );
  const request: any = foundRequest ? { ...foundRequest } : null;

  if (loadingTask) return <DetailLoader />;
  if (!task) return <Text ta="center" c="dimmed" py={80}>{lang === "mm" ? "မှတ်တမ်း မတွေ့ရှိပါ။" : "Task record not found."}</Text>;

  const canCreateTask = !task.requestId || (!!request?.approvedAt && request.status !== "Cancelled");
  const followUp = !!task.requestId && request?.status === "Completed";
  const isClosed = ["Completed", "Cancelled"].includes(task.status);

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
      default: return "gray";
    }
  };

  const handleStatusChange = async (nextStatus: string) => {
    if (!nextStatus || nextStatus === task.status) return;
    setUpdatingStatus(true);
    try {
      await update.mutateAsync({ id: task.id, values: { status: nextStatus } });
      notifications.show({
        color: "green",
        message: lang === "mm" ? "လုပ်ငန်းအခြေအနေ ပြောင်းလဲပြီးပါပြီ" : "Task status updated successfully",
      });
    } catch (err) {
      notifications.show({
        color: "red",
        message: (err as Error).message,
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <Stack gap="xl">
      {editor && <TaskEditor
        task={editor === "create" ? undefined : foundTask}
        request={foundRequest}
        standalone={!task.requestId}
        followUp={editor === "follow-up"}
        onClose={() => setEditor(null)}
        onSaved={saved => { if (saved.id !== task.id) router.push(`/dashboard/maintenance/orders/${saved.id}`); }}
      />}
      <Group justify="space-between">
        <Button 
          variant="subtle" 
          color="gray" 
          leftSection={<IconArrowLeft size={16} />}
          component={Link}
          href="/dashboard/maintenance/orders"
        >
          {t.back}
        </Button>
        <Button variant="light" color="blue" leftSection={<IconPrinter size={16} />} onClick={() => window.print()}>
          {t.print}
        </Button>
      </Group>

      <Grid gutter="xl">
        {/* Left Column (Main Details) */}
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack gap="lg">
            {/* Card 1: Task Overview */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Group justify="space-between" mb="xl">
                <Stack gap={0}>
                  <Title order={2} c="#014F86">{t.taskId}: {task.code}</Title>
                  <Text size="sm" c="dimmed" mt={4}>{t.date}: {task.date || task.createdAt}</Text>
                </Stack>
                <Badge size="xl" variant="dot" color={getStatusColor(task.status)}>
                  {task.status === "Completed" ? "Done" : task.status}
                </Badge>
              </Group>

              <Grid gutter="lg">
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.serviceType}</Text>
                  <Text fw={500}>{task.category}</Text>
                </Grid.Col>
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.priority}</Text>
                  <Badge color={getPriorityColor(task.priority)} variant="light">
                    {task.priority}
                  </Badge>
                </Grid.Col>
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.location}</Text>
                  <Group gap={4}>
                    <IconHome size={14} />
                    <Text fw={500}>{task.location}</Text>
                  </Group>
                </Grid.Col>
                <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{t.assignedTo}</Text>
                  <AssignedStaffList staff={task.assignedStaffMembers ?? []} emptyLabel={t.notAssigned} />
                  {task.technician && task.technician !== "Unassigned" && (
                    <Text size="sm" mt={4}>{task.technician} · Technician</Text>
                  )}
                </Grid.Col>
                {task.department && <Grid.Col span={6}>
                  <Text size="sm" fw={600} c="dimmed">{lang === "mm" ? "ဌာန" : "Department"}</Text>
                  <Text fw={500}>{task.department}</Text>
                </Grid.Col>}
                {task.requestId && (
                  <Grid.Col span={6}>
                    <Text size="sm" fw={600} c="dimmed">{t.relatedRequest}</Text>
                    <Text 
                      component={Link} 
                      href={`/dashboard/maintenance/${task.requestId}`} 
                      c="blue" 
                      fw={600} 
                      td="underline"
                    >
                      {task.requestCode || request?.code || task.requestId}
                    </Text>
                  </Grid.Col>
                )}
                {task.followUpOfId && (
                  <Grid.Col span={6}>
                    <Text size="sm" fw={600} c="dimmed">{t.followUp}</Text>
                    <Text 
                      component={Link} 
                      href={`/dashboard/maintenance/orders/${task.followUpOfId}`} 
                      c="grape" 
                      fw={600} 
                      td="underline"
                    >
                      {task.followUpCode || task.followUpOfId}
                    </Text>
                  </Grid.Col>
                )}
              </Grid>

              <Divider my="xl" />

              <Stack gap="xs">
                <Text size="sm" fw={600} c="dimmed">{t.description}</Text>
                <Paper p="md" bg="gray.0" radius="sm">
                  <Text size="sm" style={{ lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                    {task.task}
                  </Text>
                </Paper>
              </Stack>

              {task.complaintReason && (
                <Stack gap="xs" mt="lg">
                  <Text size="sm" fw={600} c="red">{t.complaintReason}</Text>
                  <Paper p="md" bg="red.0" radius="sm">
                    <Text size="sm" c="red.9" style={{ lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                      {task.complaintReason}
                    </Text>
                  </Paper>
                </Stack>
              )}
            </Paper>

            {/* Card 2: Parent Request Info (if tied to request) */}
            {request && (
              <Paper p="xl" radius="md" withBorder shadow="sm">
                <Group justify="space-between" mb="md">
                  <Title order={4} c="#014F86">{t.relatedRequest}</Title>
                  <Button 
                    component={Link} 
                    href={`/dashboard/maintenance/${request.id}`}
                    variant="light" 
                    size="xs"
                    rightSection={<IconExternalLink size={14} />}
                  >
                    {t.viewRequest}
                  </Button>
                </Group>
                <Grid gutter="md">
                  <Grid.Col span={6}>
                    <Text size="xs" c="dimmed">Request ID</Text>
                    <Text fw={600} size="sm" c="blue">{request.code}</Text>
                  </Grid.Col>
                  <Grid.Col span={6}>
                    <Text size="xs" c="dimmed">Unit</Text>
                    <Text size="sm" fw={500}>{request.unit}</Text>
                  </Grid.Col>
                  <Grid.Col span={6}>
                    <Text size="xs" c="dimmed">Category</Text>
                    <Text size="sm">{request.category}</Text>
                  </Grid.Col>
                  <Grid.Col span={6}>
                    <Text size="xs" c="dimmed">Request Status</Text>
                    <Badge size="sm" variant="dot" color={getStatusColor(request.status)}>
                      {request.status}
                    </Badge>
                  </Grid.Col>
                </Grid>
                {request.description && (
                  <Box mt="md">
                    <Text size="xs" c="dimmed" mb={4}>Initial Request Problem Description</Text>
                    <Text size="sm" c="dark.3">{request.description}</Text>
                  </Box>
                )}
              </Paper>
            )}

            {/* Card 3: Activity Timeline */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Title order={4} mb="xl">{t.timeline}</Title>
              <Timeline active={task.status === "Completed" ? 3 : task.status === "In Progress" ? 1 : 0} bulletSize={24} lineWidth={2}>
                <Timeline.Item 
                  bullet={<IconCheck size={12} />}
                  title={lang === "mm" ? "လုပ်ငန်း စတင်ဖန်တီးခဲ့သည်" : "Task Created"}
                >
                  <Text size="sm" mt={4}>{task.code}: {task.task}</Text>
                  <Text size="xs" c="dimmed" mt={4}>{task.createdAt || task.date}</Text>
                </Timeline.Item>

                <Timeline.Item 
                  bullet={task.assignedTo ? <IconUser size={12} /> : <IconClock size={12} />}
                  title={task.assignedTo ? (lang === "mm" ? "ဝန်ထမ်းတာဝန်ပေးအပ်ပြီး" : `Assigned to ${task.assignedTo}`) : (lang === "mm" ? "တာဝန်ပေးအပ်ရန် စောင့်ဆိုင်းဆဲ" : "Awaiting Staff Assignment")}
                >
                  <Text size="sm" mt={4}>
                    {task.assignedTo ? `${task.category} task assigned to ${task.assignedTo}` : "No staff or technician assigned yet"}
                  </Text>
                </Timeline.Item>

                <Timeline.Item 
                  bullet={task.status === "Completed" ? <IconCheck size={12} /> : task.status === "In Progress" ? <IconClock size={12} /> : <IconAlertCircle size={12} />}
                  title={`${lang === "mm" ? "လက်ရှိအခြေအနေ" : "Current Status"}: ${task.status}`}
                >
                  <Text size="sm" mt={4}>
                    {task.status === "Completed" 
                      ? (lang === "mm" ? "လုပ်ငန်းတာဝန် အောင်မြင်စွာ ပြီးစီးပါပြီ" : "Task has been completed successfully")
                      : task.status === "In Progress"
                      ? (lang === "mm" ? "ဝန်ထမ်းမှ စတင်လုပ်ဆောင်နေပါသည်" : "Work is currently in progress")
                      : task.status === "Cancelled"
                      ? (lang === "mm" ? "လုပ်ငန်းကို ပယ်ဖျက်ထားပါသည်" : "Task was cancelled")
                      : (lang === "mm" ? "လုပ်ဆောင်ရန် စောင့်ဆိုင်းနေပါသည်" : "Task is pending execution")}
                  </Text>
                </Timeline.Item>
              </Timeline>
            </Paper>
          </Stack>
        </Grid.Col>

        {/* Right Column (Resident Info & Actions) */}
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Stack gap="lg">
            {/* Resident Card */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Title order={4} mb="xl">{t.resident}</Title>
              {request ? (
                <>
                  <Group>
                    <Avatar size="lg" radius="xl" color="blue">
                      {(request.residentName || request.resident || "R").charAt(0)}
                    </Avatar>
                    <Box>
                      <Text fw={700}>{request.residentName || request.resident || "Resident"}</Text>
                      <Text size="sm" c="dimmed">{request.residentPhone || "—"}</Text>
                      <Text size="xs" c="dimmed">{t.location}: {task.location || request.unit}</Text>
                    </Box>
                  </Group>
                  {request.residentPhone && request.residentPhone !== "-" && (
                    <ContactButton 
                      variant="light" 
                      fullWidth 
                      mt="xl" 
                      leftSection={<IconMessage size={16} />} 
                      phone={request.residentPhone}
                    >
                      {lang === "mm" ? "နေထိုင်သူထံ ဆက်သွယ်ရန်" : "Contact Resident"}
                    </ContactButton>
                  )}
                </>
              ) : (
                <Box>
                  <Text size="sm" c="dimmed">
                    {lang === "mm" ? "သီးခြားဖန်တီးထားသော လုပ်ငန်းတာဝန်ဖြစ်ပါသည် (တည်နေရာ: " + task.location + ")" : "Standalone work order for: " + task.location}
                  </Text>
                </Box>
              )}
            </Paper>

            {/* Actions Card */}
            <Paper p="xl" radius="md" withBorder shadow="sm">
              <Title order={4} mb="xl">{t.actions}</Title>
              {canManage && (
                <Stack gap="md">
                  {canCreateTask && <Button leftSection={<IconPlus size={16} />} onClick={() => setEditor(followUp ? "follow-up" : "create")}>
                    {followUp
                      ? (lang === "mm" ? "ဆက်လက်လုပ်ဆောင်မည့် အလုပ်ဖန်တီးရန်" : "Create Follow-up Task")
                      : (lang === "mm" ? "လုပ်ငန်းတာဝန် ဖန်တီးရန်" : "Create Task")}
                  </Button>}
                  {!isClosed && <Button variant="light" onClick={() => setEditor("edit")}>
                    {lang === "mm" ? "တာဝန်ပေးထားသူများ ပြင်ရန်" : "Edit Assignment"}
                  </Button>}
                  <div>
                    <Text size="xs" fw={600} c="dimmed" mb={4}>{t.changeStatus}</Text>
                    <Select
                      data={["Pending", "In Progress", "Completed", "Cancelled"]}
                      value={task.status}
                      disabled={updatingStatus}
                      onChange={(val) => { if (val) handleStatusChange(val); }}
                      styles={{ input: { fontWeight: 600 } }}
                    />
                  </div>
                  {task.requestId && (
                    <Button 
                      component={Link} 
                      href={`/dashboard/maintenance/${task.requestId}`} 
                      fullWidth 
                      variant="light"
                      color="blue"
                    >
                      {t.viewRequest}
                    </Button>
                  )}
                  <Button 
                    component={Link} 
                    href="/dashboard/maintenance/orders" 
                    fullWidth 
                    variant="default"
                  >
                    {t.back}
                  </Button>
                </Stack>
              )}
            </Paper>
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
