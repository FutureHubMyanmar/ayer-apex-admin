"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useParams } from "next/navigation";
import { Button } from "@mantine/core";
import { IconUser, IconClock } from "@tabler/icons-react";
import { RecordDetail } from "@/components/admin-ui/record-detail";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { Fields, PropertyLink } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem } from "@/lib/client/use-resource";
import { useRecordActions } from "@/components/crud/record-actions";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { DetailLoader } from "@/components/crud/detail-loader";

export default function VisitorHistoryDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const { data: found, isLoading, error, refetch } = useResourceItem("visitors", id);
  const { update, busy } = useRecordActions("visitors", id);
  if (isLoading) return <DetailLoader />;
  if (!found) return <RecordLoadPanel label="Visitor" list="/dashboard/visitors/history" error={error} retry={() => void refetch()} />;
  const item: any = { ...found, status: found.historyStatus };
  return <VisitorDetailLayout>
    <RecordDetail title="Visitor History Details" subtitle={item.code + " · " + item.visitor}
      breadcrumbs={[{ label: "Visitors", href: "/dashboard/overview/visitors" },
        { label: "Visitor History", href: "/dashboard/visitors/history" }, { label: item.code }]}
      actions={<>
        {item.status === 'Inside' && (
          <Button data-page-action="edit" variant="light" color="apex"  loading={busy === "Checked Out"} onClick={() => update({ status: "Checked Out" }, { confirm: "Check this visitor out now?", success: "Visitor checked out" })}>Force Checkout</Button>
        )}
        <EditRecordButton resource="visitors" row={found} variant="light" color="gray" >Edit Visitor / ID Details</EditRecordButton>
      </>}
      cards={[
        { label: "Status", value: item.status }, { label: "Check-in", value: item.entryTime },
        { label: "Check-out", value: item.exitTime === "-" ? "—" : item.exitTime }, { label: "Duration", value: item.duration },
      ]}>
      <SectionCard variant="detail" title="Visitor Information" iconTone="pink" icon={<IconUser size={18} />}>
        <Fields entries={[["Name", item.visitor], ["Phone", item.phone], ["ID Type", item.idType], ["ID Number", item.idNumber]]} />
      </SectionCard>
      <SectionCard variant="detail" title="Visit Details" iconTone="pink" icon={<IconClock size={18} />}>
        <Fields entries={[["Host Unit", <PropertyLink key="unit" resource="units" id={item._raw.unitId} label={item.hostUnit} />],
          ["Visitor Type", item.type], ["Purpose", item.purpose], ["Expected Check-out", item.expectedOut]]} />
      </SectionCard>
    </RecordDetail>
  </VisitorDetailLayout>;
}
