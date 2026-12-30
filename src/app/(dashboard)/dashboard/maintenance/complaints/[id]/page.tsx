"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useParams } from "next/navigation";
import { Button, Textarea } from "@mantine/core";
import { IconSend, IconMessage, IconClipboardList } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { DetailPanels, HistoryCard, ResidentCard } from "@/components/admin-ui/detail-panels";
import { Fields, PropertyLink } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { useEffect, useState } from "react";
import { useRecordActions } from "@/components/crud/record-actions";
import { appDayjs } from "@/lib/date-time";

export default function ComplaintDetailPage() {
  const params = useParams();
  const { lang } = useTranslation();
  const id = params.id as string;

  const t = {
    en: {
      back: "Back to Complaints",
      print: "Print Complaint",
      details: "Complaint Details",
      status: "Status",
      subject: "Subject",
      unit: "Unit",
      date: "Date Filed",
      description: "Description",
      resident: "Resident Information",
      timeline: "Resolution Timeline",
      actions: "Manage Complaint",
      resolve: "Mark as Resolved",
      investigate: "Start Investigation",
      reject: "Dismiss Complaint",
      feedback: "Official Response",
      sendResponse: "Send Response to Resident",
    },
    mm: {
      back: "တိုင်ကြားချက်များသို့ ပြန်သွားရန်",
      print: "တိုင်ကြားချက်ထုတ်ရန်",
      details: "တိုင်ကြားမှုအသေးစိတ်",
      status: "အခြေအနေ",
      subject: "ခေါင်းစဉ်",
      unit: "အခန်း",
      date: "တိုင်ကြားသည့်ရက်စွဲ",
      description: "ဖော်ပြချက်",
      resident: "နေထိုင်သူအချက်အလက်",
      timeline: "ဖြေရှင်းမှုမှတ်တမ်း",
      actions: "စီမံခန့်ခွဲရန်",
      resolve: "ဖြေရှင်းပြီးကြောင်းသတ်မှတ်ရန်",
      investigate: "စုံစမ်းစစ်ဆေးမှုစတင်ရန်",
      reject: "ပယ်ဖျက်ရန်",
      feedback: "တရားဝင်တုံ့ပြန်မှု",
      sendResponse: "နေထိုင်သူထံ တုံ့ပြန်မှုပေးပို့ရန်",
    }
  }[lang === "mm" ? "mm" : "en"];

  const { data: found, isLoading, error, refetch } = useResourceItem("complaints", id);
  const { update, busy } = useRecordActions("complaints", id);
  const [response, setResponse] = useState("");
  useEffect(() => setResponse(String(found?.response ?? "")), [found?.response]);
  if (isLoading) return <DetailLoader />;
  if (!found) return <RecordLoadPanel label="Complaint" list="/dashboard/maintenance/complaints" error={error} retry={() => void refetch()} />;
  const complaint = found;

  const unit = <PropertyLink resource="units" id={complaint._raw.unitId ?? complaint.residentUnitId} label={complaint.unit} />;
  return <VisitorDetailLayout>
    <DetailPanels title={t.details} subtitle={complaint.code + " · " + complaint.subject}
      breadcrumbs={[{ label: "Maintenance", href: "/dashboard/overview/maintenance" },
        { label: "Complaints", href: "/dashboard/maintenance/complaints" }, { label: complaint.code ?? id }]}
      actions={<>
        <Button data-page-action="edit" color="apex" radius="md" disabled={complaint.status !== "Pending"} loading={busy === "In Progress"} onClick={() => update({ status: "In Progress" })}>
          {t.investigate}
        </Button>
        <Button data-page-action="edit" color="green" radius="md" disabled={["Resolved", "Closed"].includes(complaint.status)} loading={busy === "Resolved"} onClick={() => update({ status: "Resolved" })}>
          {t.resolve}
        </Button>
        <Button data-page-action="reject" variant="outline" color="red" radius="md" disabled={["Resolved", "Closed"].includes(complaint.status)} loading={busy === "Closed"} onClick={() => update({ status: "Closed" }, { confirm: "Close this complaint without resolving it?" })}>
          {t.reject}
        </Button>
      </>}
      cards={[{ label: t.status, value: complaint.status }, { label: t.unit, value: unit },
        { label: t.date, value: complaint.date }, { label: t.feedback, value: complaint.respondedAt || "—" }]}
      panels={[{ id: "timeline", label: t.timeline, content: <HistoryCard title={t.timeline} events={[
        { title: t.date, date: complaint.date, description: complaint.subject },
        ...(complaint.respondedAt ? [{ title: t.feedback, date: complaint.respondedAt, description: complaint.response }] : []),
        { title: "Last Updated", date: appDayjs(complaint._raw.updatedAt).format("YYYY-MM-DD HH:mm"), description: complaint.status },
      ]} /> }]}>
      <SectionCard variant="detail" title={t.details} iconTone="pink" icon={<IconClipboardList size={18} />}>
        <Fields entries={[[t.subject, complaint.subject], [t.description, complaint.description]]} />
      </SectionCard>
      <ResidentCard row={complaint} title={t.resident} />
      <SectionCard variant="detail" title={t.feedback} iconTone="pink" icon={<IconMessage size={18} />}>
        <Textarea
          placeholder="Type your response to the resident here..."
          label="Management Response"
          description={complaint.respondedAt ? `Last saved ${complaint.respondedAt}` : undefined}
          minRows={4}
          autosize
          mb="md"
          value={response}
          onChange={(e) => setResponse(e.currentTarget.value)}
        />
        <Button
          leftSection={<IconSend size={16} />}
          color="apex"
          disabled={!response.trim() || response === (complaint.response ?? "")}
          loading={busy !== null && busy !== "Resolved" && busy !== "Closed"}
          onClick={() =>
            // Replying moves a new complaint into "In Progress"
            update({ response: response.trim(), ...(complaint.status === "Pending" ? { status: "In Progress" } : {}) }, { success: "Response saved" })
          }
        >
          {t.sendResponse}
        </Button>
      </SectionCard>
    </DetailPanels>
  </VisitorDetailLayout>;
}
