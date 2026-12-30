"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useParams } from "next/navigation";
import { IconUserCog, IconClipboardList } from "@tabler/icons-react";
import { DetailPanels, TaskRecords } from "@/components/admin-ui/detail-panels";
import { DetailLoader } from "@/components/crud/detail-loader";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { Fields, PropertyLink, RelatedRecords } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem } from "@/lib/client/use-resource";

export default function TechnicianDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: technician, isLoading, error, refetch } = useResourceItem("technicians", id);
  if (isLoading) return <DetailLoader />;
  if (!technician) return <RecordLoadPanel label="Technician" list="/dashboard/maintenance/technician" error={error} retry={() => void refetch()} />;
  const filters = { technicianId: id };
  return <VisitorDetailLayout>
    <DetailPanels title="Technician Details" subtitle={technician.code + " · " + technician.name}
      breadcrumbs={[{ label: "Maintenance", href: "/dashboard/overview/maintenance" },
        { label: "Technicians", href: "/dashboard/maintenance/technician" }, { label: technician.name }]}
      actions={<EditRecordButton resource="technicians" row={technician}>Edit Technician</EditRecordButton>}
      cards={[
        { label: "Status", value: technician.status }, { label: "Specialty", value: technician.specialty },
        { label: "Assigned Tasks", value: technician.totalJobs }, { label: "Maintenance Requests", value: technician.requestCount },
      ]}
      panels={[
        { id: "tasks", label: "Assigned Tasks", content: <TaskRecords title="Assigned Tasks" filters={filters} /> },
        { id: "requests", label: "Maintenance Requests", content: <RelatedRecords resource="maintenance-requests"
          filters={filters} title="Maintenance Requests" icon={<IconClipboardList size={18} />}
          columns={[["code", "Request", row => <PropertyLink resource="maintenance" id={row.id} label={row.code} />],
            ["category", "Category"], ["unit", "Unit"], ["date", "Date"], ["status", "Status"]]} /> },
      ]}>
      <SectionCard title="Technician Information" variant="detail" iconTone="pink" icon={<IconUserCog size={18} />}>
        <Fields entries={[["Name", technician.name], ["Phone", technician.phone], ["Technician ID", technician.code],
          ["Current Task", <PropertyLink key="task" resource="maintenance/orders" id={technician.currentTaskId} label={technician.currentTask} />]]} />
      </SectionCard>
    </DetailPanels>
  </VisitorDetailLayout>;
}
