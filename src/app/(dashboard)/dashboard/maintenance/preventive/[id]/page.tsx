"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useParams } from "next/navigation";
import { Button, Group, List } from "@mantine/core";
import { IconCheck, IconCalendar, IconTools, IconListCheck } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { DetailPanels, HistoryCard } from "@/components/admin-ui/detail-panels";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { appDayjs as dayjs, toPickerDate } from "@/lib/date-time";
import { DatePickButton, useRecordActions } from "@/components/crud/record-actions";
import { EditRecordButton } from "@/components/crud/edit-record-button";

/** Next service date after completing one, from the task's frequency */
const NEXT_DUE: Record<string, [number, "week" | "month" | "year"]> = {
  Weekly: [1, "week"],
  Monthly: [1, "month"],
  Quarterly: [3, "month"],
  "Semi-Annually": [6, "month"],
  Annually: [1, "year"],
};

export default function PreventiveDetailPage() {
  const params = useParams();
  const { lang } = useTranslation();
  const id = params.id as string;

  const t = {
    en: {
      back: "Back to Schedule",
      print: "Print Work Order",
      details: "Preventive Maintenance Details",
      status: "Status",
      equipment: "Equipment",
      location: "Location",
      frequency: "Frequency",
      nextDue: "Next Due Date",
      lastService: "Last Service Date",
      description: "Service Description",
      checklist: "Maintenance Checklist",
      assignedTo: "Assigned Team/Technician",
      actions: "Schedule Actions",
      complete: "Mark Task as Completed",
      reschedule: "Reschedule Task",
      cancel: "Cancel Schedule",
    },
    mm: {
      back: "အချိန်ဇယားသို့ ပြန်သွားရန်",
      print: "လုပ်ငန်းအမိန့်ထုတ်ရန်",
      details: "ကြိုတင်ထိန်းသိမ်းမှု အသေးစိတ်",
      status: "အခြေအနေ",
      equipment: "စက်ကိရိယာ",
      location: "တည်နေရာ",
      frequency: "ကြိမ်နှုန်း",
      nextDue: "နောက်တစ်ကြိမ်လုပ်ဆောင်ရမည့်ရက်",
      lastService: "နောက်ဆုံးလုပ်ဆောင်ခဲ့သည့်ရက်",
      description: "ဝန်ဆောင်မှုဖော်ပြချက်",
      checklist: "စစ်ဆေးရမည့်စာရင်း",
      assignedTo: "တာဝန်ပေးထားသည့်အဖွဲ့/စက်မှုကျွမ်းကျင်သူ",
      actions: "စီမံခန့်ခွဲရန်",
      complete: "ပြီးစီးကြောင်းသတ်မှတ်ရန်",
      reschedule: "အချိန်ညှိရန်",
      cancel: "အချိန်ဇယားဖျက်ရန်",
    }
  }[lang === "mm" ? "mm" : "en"];

  const { data: found, isLoading, error, refetch } = useResourceItem("preventive-tasks", id);
  const { update, busy } = useRecordActions("preventive-tasks", id);
  if (isLoading) return <DetailLoader />;
  if (!found) return <RecordLoadPanel label="Preventive Task" list="/dashboard/maintenance/preventive" error={error} retry={() => void refetch()} />;
  const task = found;
  const finished = task.status === "Cancelled";
  const completeService = () => {
    const [n, unit] = NEXT_DUE[task.frequency] ?? [1, "month"];
    const nextDue = dayjs().add(n, unit).format("YYYY-MM-DD");
    update(
      { lastService: dayjs().format("YYYY-MM-DD"), nextDue, status: "Scheduled" },
      { confirm: `Record today's service? The next ${task.frequency.toLowerCase()} service will be scheduled for ${nextDue}.`, success: `Service recorded. Next due ${nextDue}` }
    );
  };

  const history = lang === "mm" ? "ပြုပြင်ထိန်းသိမ်းမှုမှတ်တမ်း" : "Maintenance History";
  return <VisitorDetailLayout>
    <DetailPanels title={t.details} subtitle={task.code + " · " + task.equipment}
      breadcrumbs={[{ label: "Maintenance", href: "/dashboard/overview/maintenance" },
        { label: "Preventive Schedule", href: "/dashboard/maintenance/preventive" }, { label: task.code ?? id }]}
      actions={<EditRecordButton resource="preventive-tasks" row={found}>{lang === "mm" ? "ပြင်ဆင်ရန်" : "Edit Schedule"}</EditRecordButton>}
      cards={[
        { label: t.status, value: task.status }, { label: t.frequency, value: task.frequency },
        { label: t.lastService, value: task.lastService }, { label: t.nextDue, value: task.nextDue },
      ]}
      panels={[{ id: "history", label: history, content: <HistoryCard title={history} events={task.history} /> }]}>
      <SectionCard variant="detail" title={t.details} iconTone="pink" icon={<IconTools size={18} />}>
        <Fields entries={[[t.equipment, task.equipment], [t.location, task.location], [t.assignedTo, task.assignedTechnician], [t.description, task.notes]]} />
      </SectionCard>
      <SectionCard variant="detail" title={t.checklist} iconTone="pink" icon={<IconListCheck size={18} />}>
        {task.checklist.length ? <List spacing="xs" size="sm">
          {task.checklist.map((entry: string, index: number) => <List.Item key={index}>{entry}</List.Item>)}
        </List> : "—"}
      </SectionCard>
      <SectionCard variant="detail" title={t.actions} iconTone="pink" icon={<IconCalendar size={18} />}>
        <Group>
          <Button  color="green" radius="md" leftSection={<IconCheck size={16} />} disabled={finished} loading={busy === "Scheduled"} onClick={completeService}>
            {t.complete}
          </Button>
          <DatePickButton

            color="apex"
            variant="light"
            radius="md"
            leftSection={<IconCalendar size={16} />}
            disabled={finished}
            loading={busy === "update"}
            minDate={toPickerDate(new Date())}
            onPick={(date) => {
              const selected = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
              return update({ nextDue: selected }, { success: `Rescheduled to ${selected}` });
            }}
          >
            {t.reschedule}
          </DatePickButton>
          <Button data-page-action="edit"  variant="outline" color="red" radius="md" disabled={finished} loading={busy === "Cancelled"} onClick={() => update({ status: "Cancelled" }, { confirm: "Cancel this maintenance schedule?" })}>
            {t.cancel}
          </Button>
        </Group>
      </SectionCard>
    </DetailPanels>
  </VisitorDetailLayout>;
}
