"use client";

import { useParams, useRouter } from "next/navigation";
import { ActionIcon, Text, Button, Modal, Stack, Textarea, Group } from "@mantine/core";
import { IconEdit, IconEye, IconCheck, IconPlus, IconX, IconTools } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { DetailPanels, HistoryCard, ResidentCard, TaskRecords } from "@/components/admin-ui/detail-panels";
import { Fields, PropertyLink } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import Link from "next/link";
import { useState } from "react";
import { AssignedStaffList } from "@/components/maintenance/assigned-staff-list";
import type { StaffOption } from "@/lib/client/service-task-options";
import { useServiceAccess } from "@/components/maintenance/service-access";
import { useRecordActions } from "@/components/crud/record-actions";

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
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  if (isLoading) return <DetailLoader />;
  if (!found) return <Text ta="center" c="dimmed" py={80}>{lang === "mm" ? "မှတ်တမ်း မတွေ့ရှိပါ။" : "Record not found."}</Text>;
  const request = found;
  const rework = request.status === "Rework Requested";
  const statusLabel = rework ? "Rework" : request.status === "Completed" ? "Done" : request.status;
  const canCreateTask = canManage && !!request.approvedAt && !["Completed", "Cancelled", "Declined"].includes(request.status);
  const tasks: any[] = request.tasks ?? [];
  const assignedStaff = [...new Map<string, StaffOption>(tasks.flatMap(task =>
    (task.assignedStaffMembers ?? []).map((person: StaffOption) => [person.id, person] as const),
  )).values()];

  const open = !request.approvedAt && !["Cancelled", "Declined", "Completed"].includes(request.status);
  const unit = <PropertyLink resource="units" id={request._raw.unitId} label={request.unit} />;
  return <VisitorDetailLayout>
    <DetailPanels title={t.requestId} subtitle={request.code + " · " + request.category}
      breadcrumbs={[{ label: "Maintenance", href: "/dashboard/overview/maintenance" },
        { label: "Maintenance Requests", href: "/dashboard/maintenance" }, { label: request.code ?? id }]}
      actions={canManage && <>
        {open && <>
          <Button leftSection={<IconCheck size={16} />} loading={busy === "update"} onClick={() => update({ approve: true })}>{t.approve}</Button>
          <Button leftSection={<IconX size={16} />} loading={busy === "Declined"} onClick={() => { setDeclineReason(""); setDeclineOpen(true); }}>{t.reject}</Button>
        </>}
        {canCreateTask && <Button color="#b0163f" radius="md" leftSection={<IconPlus size={16} />} onClick={() => {
          const query = new URLSearchParams({ request: id, mode: "create", returnTo: `/dashboard/maintenance/${id}` });
          router.push(`/dashboard/maintenance/task-form?${query}`);
        }}>
          {lang === "mm" ? "လုပ်ငန်းတာဝန် ဖန်တီးရန်" : "Create Task"}
        </Button>}
        {request.category !== "VIP-Visitor" && <Button component={Link} href="/dashboard/maintenance/orders">{t.manageInTasks}</Button>}
      </>}
      cards={[
        { label: t.status, value: statusLabel }, { label: t.priority, value: request.priority },
        { label: t.unit, value: unit }, { label: t.date, value: request.date },
      ]}
      panels={[
        { id: "tasks", label: t.tasksTitle + " (" + tasks.length + ")", content: (
          <TaskRecords filters={{ requestId: id }} title={t.tasksTitle}
            renderActions={task => {
              const view = lang === "mm" ? "ကြည့်ရန်" : "View";
              const edit = lang === "mm" ? "ပြင်ရန်" : "Edit";
              const query = new URLSearchParams({ task: task.id, mode: "edit", returnTo: `/dashboard/maintenance/${id}` });
              return <Group gap={4} wrap="nowrap">
                <ActionIcon component={Link} variant="subtle" color="gray" title={view}
                  aria-label={view + " " + task.code} href={`/dashboard/maintenance/orders/${task.id}`}>
                  <IconEye size={16} />
                </ActionIcon>
                {canManage && !["Completed", "Cancelled"].includes(task.status) && (
                  <ActionIcon component={Link} variant="subtle" color="blue" title={edit}
                    aria-label={edit + " " + task.code} href={`/dashboard/maintenance/task-form?${query}`}>
                    <IconEdit size={16} />
                  </ActionIcon>
                )}
              </Group>;
            }}
            renderAssignmentAction={canManage && rework ? task => {
              if (!task.followUpOfId || task.status !== "Pending" || task.assignedTo !== "Unassigned") return null;
              const query = new URLSearchParams({ task: task.id, mode: "edit", returnTo: `/dashboard/maintenance/${id}` });
              return <Button size="xs" variant="light" component={Link} href={`/dashboard/maintenance/task-form?${query}`}>
                {lang === "mm" ? "တာဝန်ပေးရန်" : "Assign rework"}
              </Button>;
            } : undefined} />
        ) },
        { id: "history", label: t.timeline, content: <HistoryCard title={t.timeline} events={request.history} /> },
      ]}>
      <SectionCard variant="detail" title={t.requestId} iconTone="pink" icon={<IconTools size={18} />}>
        <Fields entries={[
          [t.category, request.category], [t.description, request.description],
          [t.assignedTo, <AssignedStaffList key="staff" staff={assignedStaff} emptyLabel={request.assignedStaff || t.notAssigned} />],
          ...(canManage ? [["Technician", request.assignedTechnician] as [string, string]] : []),
          ["Cost", request.cost], ["Approved", request.approvedAt],
          ...(request.imageFileName ? [["Image", request.imageFileName] as [string, string]] : []),
        ]} />
      </SectionCard>
      <ResidentCard row={request} title={t.resident} />
    </DetailPanels>
    {canManage && (
      <Modal
        opened={declineOpen}
        styles={{ header: { backgroundColor: "#b0163f" } }}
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
              color="#b0163f"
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
    )}
  </VisitorDetailLayout>;
}
