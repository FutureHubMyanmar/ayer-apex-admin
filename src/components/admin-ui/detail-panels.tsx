"use client";

import { useState, type ReactNode } from "react";
import { IconHistory, IconTools, IconUser } from "@tabler/icons-react";
import { RecordDetail, type RecordDetailProps } from "./record-detail";
import { SectionCard } from "@/components/ui/section-card";
import { RequestTaskTable } from "@/components/maintenance/request-task-table";
import { Fields, PropertyLink, RelatedRecords } from "@/components/property/property-detail";
import { ContactButton } from "@/components/crud/record-actions";
import type { ResourceRow } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";

type Panel = { id: string; label: string; content: ReactNode };

export function DetailPanels({ panels = [], notice, ...props }: Omit<RecordDetailProps, "tabs" | "tab" | "onChange"> & {
  panels?: Panel[];
  notice?: ReactNode;
}) {
  const { lang } = useTranslation();
  const [selected, setSelected] = useState("overview");
  const active = panels.find(panel => panel.id === selected);
  const tabs = [{ id: "overview", label: lang === "mm" ? "အကျဉ်းချုပ်" : "Overview" }, ...panels];
  return <RecordDetail {...props} tabs={tabs} tab={active?.id ?? "overview"} onChange={setSelected}>
    {notice}
    {active ? active.content : props.children}
  </RecordDetail>;
}

type Activity = { title: string; date: string; description?: string };
export function HistoryCard({ title, events }: { title: string; events: Activity[] }) {
  return <SectionCard variant="detail" iconTone="pink" icon={<IconHistory size={18} />} title={title}>
    <Fields entries={events.map(event => [event.title, <div key={event.title + event.date}>
      {event.date}{event.description && <div style={{ fontWeight: 400 }}>{event.description}</div>}
    </div>])} />
  </SectionCard>;
}

export function ResidentCard({ row, title }: { row: ResourceRow; title: string }) {
  const { lang } = useTranslation();
  const phone = row.residentPhone;
  return <SectionCard variant="detail" iconTone="pink" icon={<IconUser size={18} />} title={title}
    actions={phone && phone !== "-" && <ContactButton phone={phone} size="xs" variant="light" color="#b0163f">{lang === "mm" ? "ဆက်သွယ်ရန်" : "Contact Resident"}</ContactButton>}>
    <Fields entries={[
      [lang === "mm" ? "အမည်" : "Name", <PropertyLink key="resident" resource="residents/directory" id={row._raw.residentId ?? row.currentResidentId} label={row.residentName} />],
      [lang === "mm" ? "ဖုန်း" : "Phone", phone],
      [lang === "mm" ? "အခန်း" : "Unit", <PropertyLink key="unit" resource="units" id={row._raw.unitId ?? row.residentUnitId} label={row.unit} />],
    ]} />
  </SectionCard>;
}

export function TaskRecords({ filters, title, renderAssignmentAction, renderActions }: {
  filters: Record<string, string>;
  title: string;
  renderActions?: (task: ResourceRow) => ReactNode;
  renderAssignmentAction?: (task: ResourceRow) => ReactNode;
}) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const columns: [string, string, ((task: ResourceRow) => ReactNode)?][] = [
      ["code", mm ? "လုပ်ငန်းအမှတ်" : "Task ID", row => <PropertyLink resource="maintenance/orders" id={row.id} label={row.code} />],
      ["category", mm ? "အမျိုးအစား" : "Category"], ["task", mm ? "လုပ်ငန်း" : "Task"],
      ["assignedTo", mm ? "တာဝန်ခံ" : "Assigned To", renderAssignmentAction
        ? row => renderAssignmentAction(row) ?? row.assignedTo
        : undefined],
      ["priority", mm ? "ဦးစားပေး" : "Priority"],
      ["status", mm ? "အခြေအနေ" : "Status"],
  ];
  if (renderActions) {
    return <RequestTaskTable key={filters.requestId} requestId={filters.requestId} title={title}
      columns={columns} renderActions={renderActions} />;
  }
  return <RelatedRecords resource="work-orders" filters={filters} title={title} icon={<IconTools size={18} />} columns={columns} />;
}
