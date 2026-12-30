"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Text, Button, Select, Image, SimpleGrid, Divider, Group, Paper, Modal, UnstyledButton } from "@mantine/core";
import { IconPlus, IconTools, IconPhoto, IconMaximize, IconClipboardList } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useResourceItem, useResourceMutations } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { DetailPanels, HistoryCard, ResidentCard, TaskRecords } from "@/components/admin-ui/detail-panels";
import { Fields, PropertyLink } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import Link from "next/link";
import { AssignedStaffList } from "@/components/maintenance/assigned-staff-list";
import { useServiceAccess } from "@/components/maintenance/service-access";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { appDayjs } from "@/lib/date-time";

export default function TaskDetailPage() {
  const { canManage } = useServiceAccess();
  const params = useParams();
  const router = useRouter();
  const fromRework = useSearchParams().get("from") === "rework";
  const { lang } = useTranslation();
  const id = params.id as string;
  const { update } = useResourceMutations("work-orders");
  const openTaskForm = (mode: "edit" | "create" | "follow-up") => {
    const query = new URLSearchParams({ mode: mode === "create" ? "create-from-task" : mode, returnTo: `/dashboard/maintenance/orders/${task.id}` });
    if (mode !== "create") query.set("task", task.id);
    if (task.requestId) query.set("request", task.requestId);
    else query.set("standalone", "1");
    router.push(`/dashboard/maintenance/task-form?${query}`);
  };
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

  const { data: foundTask, isLoading: loadingTask, error, refetch } = useResourceItem("work-orders", id);
  const task: any = foundTask ? { ...foundTask } : null;

  const { data: foundRequest, isLoading: loadingRequest } = useResourceItem(
    "maintenance-requests",
    task?.requestId || undefined
  );
  const request = foundRequest;

  if (loadingTask) return <DetailLoader />;
  if (!task) return <RecordLoadPanel label="Work Order" list="/dashboard/maintenance/orders" error={error} retry={() => void refetch()} />;

  const isVip = request?.category === "VIP-Visitor";
  const requestDetail = (isVip ? "/dashboard/visitors/vip-visitor/" : "/dashboard/maintenance/") + encodeURIComponent(task.requestId ?? "");
  const canCreateTask = !task.requestId || (isVip ? !["Completed", "Cancelled"].includes(request.status) : !!request?.approvedAt && request.status !== "Cancelled");
  const followUp = !!task.requestId && request?.status === "Completed";
  const isClosed = ["Completed", "Cancelled"].includes(task.status);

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
  return <VisitorDetailLayout>
    <DetailPanels title={t.taskId} subtitle={task.code + " · " + task.category}
      breadcrumbs={[{ label: "Maintenance", href: "/dashboard/overview/maintenance" },
        { label: "Assign Tasks", href: "/dashboard/maintenance/orders" }, { label: task.code }]}
      actions={<>
          {fromRework && task.requestId && <Button component={Link} variant="default"
            href={`/dashboard/maintenance/${encodeURIComponent(task.requestId)}`}>
            {lang === "mm" ? "မူလတောင်းဆိုချက်သို့ ပြန်သွားရန်" : "Back to Service Request"}
          </Button>}
          {canManage && <>
          {!isClosed && <Button data-page-action="create" leftSection={<IconPlus size={16} />} onClick={() => openTaskForm("edit")}>
            {lang === "mm" ? "တာဝန်ပေးရန်" : "Assign Task"}
          </Button>}
          {canCreateTask && <Button variant="light" onClick={() => openTaskForm(followUp ? "follow-up" : "create")}>
            {followUp
              ? (lang === "mm" ? "ဆက်လက်လုပ်ဆောင်မည့် အလုပ်ဖန်တီးရန်" : "Create Follow-up Task")
              : (lang === "mm" ? "လုပ်ငန်းတာဝန်အသစ် ဖန်တီးရန်" : "Create New Task")}
          </Button>}
          </>}
      </>}
      cards={[
        { label: t.status, value: task.status }, { label: t.priority, value: task.priority },
        { label: t.serviceType, value: task.category }, { label: t.date, value: task.createdAt ?? task.date },
      ]}
      panels={[
        { id: "follow-ups", label: lang === "mm" ? "ဆက်လက်ဆောင်ရွက်မှုများ" : "Follow-up Tasks", content: <TaskRecords filters={{ followUpOfId: id }} title="Follow-up Tasks" /> },
        { id: "timeline", label: t.timeline, content: <HistoryCard title={t.timeline} events={[
          { title: t.date, date: task.createdAt, description: task.task },
          { title: "Last Updated", date: appDayjs(task._raw.updatedAt).format("YYYY-MM-DD HH:mm"), description: task.status },
        ]} /> },
      ]}>
      <SectionCard variant="detail" iconTone="pink" title={t.taskId} icon={<IconTools size={18} />}
        actions={canManage && <Select aria-label={t.changeStatus} placeholder={t.changeStatus}
          data={["Pending", "In Progress", "Completed", "Cancelled"]} value={task.status}
          disabled={updatingStatus} allowDeselect={false} onChange={value => { if (value) void handleStatusChange(value); }} />}>
        <Fields entries={[
          [t.description, task.task], [t.location, task.location], ["Department", task.department],
          [t.assignedTo, <AssignedStaffList key="staff" staff={task.assignedStaffMembers ?? []} emptyLabel={t.notAssigned} />],
          ["Technician", task.technician], ["Cost", task.cost],
          [t.followUp, <PropertyLink key="parent" resource="maintenance/orders" id={task.followUpOfId} label={task.followUpCode} />],
          [t.complaintReason, task.complaintReason],
        ]} />
        <Divider my="lg" />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TaskPhoto key={id + "-start"} src={task.starImage ?? task.startImage ?? task.startPhoto ?? task.before_image} stage="start" mm={lang === "mm"} />
          <TaskPhoto key={id + "-end"} src={task.completionImage ?? task.completionPhoto ?? task.after_image} stage="end" mm={lang === "mm"} />
        </SimpleGrid>
      </SectionCard>
      {task.requestId && <SectionCard variant="detail" iconTone="pink" title={t.relatedRequest} icon={<IconClipboardList size={18} />}
        actions={<Button component={Link} href={requestDetail} size="xs" variant="light" color="apex">{t.viewRequest}</Button>}>
        {loadingRequest ? <DetailLoader /> : request ? <Fields entries={[
          ["Request ID", request.code], [t.status, request.status], [t.serviceType, request.category], [t.description, request.description],
        ]} /> : <p role="alert">Request unavailable.</p>}
      </SectionCard>}
      {request && <ResidentCard row={request} title={t.resident} />}
    </DetailPanels>
  </VisitorDetailLayout>;
}

function TaskPhoto({ src, stage, mm }: { src?: string | null; stage: "start" | "end"; mm: boolean }) {
  const [opened, setOpened] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = stage === "start" ? (mm ? "စတင်ချိန်ပုံ" : "Start Image") : (mm ? "ပြီးဆုံးချိန်ပုံ" : "Completion Image");
  const view = mm ? "ပုံအပြည့်ကြည့်ရန်" : "View full image";

  return (
    <div>
      <Text fw={600} size="sm" mb="xs">{label}</Text>
      {src && !failed ? (
        <>
          <UnstyledButton display="block" w="100%" aria-label={view + " - " + label} onClick={() => setOpened(true)}>
            <Image src={src} alt={label} h={200} fit="contain" radius="md" bg="var(--mantine-color-default-hover)"
              onError={() => setFailed(true)} />
            <Group gap={5} mt="xs" c="apex">
              <IconMaximize size={15} aria-hidden />
              <Text size="sm" fw={500}>{view}</Text>
            </Group>
          </UnstyledButton>
          <Modal opened={opened} onClose={() => setOpened(false)} title={label} centered size="xl">
            <Image src={src} alt={label} mah="70vh" fit="contain" />
          </Modal>
        </>
      ) : (
        <Paper withBorder radius="md" p="md" style={{ borderStyle: "dashed" }}>
          <Group gap="xs" c="dimmed">
            <IconPhoto size={20} aria-hidden />
            <Text size="sm">{src ? (mm ? "ပုံဖွင့်မရပါ" : "Unable to load photo") : (mm ? "ပုံမတင်ရသေးပါ" : "No photo uploaded yet")}</Text>
          </Group>
        </Paper>
      )}
    </div>
  );
}
