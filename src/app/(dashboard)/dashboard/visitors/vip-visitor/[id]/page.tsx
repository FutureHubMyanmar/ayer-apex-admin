"use client";

import { use } from "react";
import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { ApprovalWorkflow } from "@/components/crud/approval-workflow";
import { Group, Image, SimpleGrid, Text } from "@mantine/core";
import { IconPhotoOff, IconUser } from "@tabler/icons-react";
import { DetailPanels, TaskRecords } from "@/components/admin-ui/detail-panels";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { Fields, PropertyLink } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem } from "@/lib/client/use-resource";

export default function VipRequestDetail(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { data: request, isLoading, isError, error, refetch } = useResourceItem("maintenance-requests", params.id);
  if (isLoading) return <Text>Loading VIP request…</Text>;
  if (isError || request?._raw.category !== "VIP-Visitor") {
    return <RecordLoadPanel label="VIP Request" list="/dashboard/visitors/vip-visitor" error={error} retry={() => void refetch()} />;
  }
  return <VisitorDetailLayout>
    <DetailPanels title="VIP Visitor Details" subtitle={[request.code, request.visitorName].filter(Boolean).join(" · ")}
      breadcrumbs={[{ label: "Visitors", href: "/dashboard/overview/visitors" },
        { label: "VIP Visitors", href: "/dashboard/visitors/vip-visitor" }, { label: request.code ?? params.id }]}
      cards={[
        { metric: "status", label: "Status", value: request.status },
        { metric: "priority", label: "Priority", value: request.priority },
        { metric: "registered", label: "Registered", value: request.requestDateTime },
        { metric: "taskCount", label: "Assigned Tasks", value: request.taskCount },
      ].map(({ value, ...card }) => ({ ...card, value: <Text component="span" size="md">{value}</Text> }))}
      panels={[{ id: "tasks", label: "Assigned Tasks", content: <TaskRecords filters={{ requestId: params.id }} title="Assigned Tasks" /> }]}>
      <ApprovalWorkflow resource="vip-visitors" status={request.status} wasPickedUp={request.wasPickedUp} />
      <SectionCard variant="detail" title="VIP Visitor Information" iconTone="pink" icon={<IconUser size={18} />}>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
          <Fields entries={[["Visitor", request.visitorName], ["Host", request.host],
            ["Unit", <PropertyLink key="unit" resource="units" id={request._raw.unitId} label={request.unit} />],
            ["Location", request.destination], ["Assigned Staff", request.assignedStaff], ["Description", request.description]]} />
          {request.imageFileName ? (
            <figure style={{ margin: 0 }}>
              <Image
                src={`/api/vip-requests/${params.id}/image`}
                alt={`Visitor image for ${request.code}`}
                fit="contain"
                h={{ base: 220, sm: 300 }}
                radius="md"
                bg="var(--mantine-color-default-hover)"
                fallbackSrc="/ayar-apex-icon.svg"
              />
              <Text component="figcaption" mt="xs" size="xs" ta="center" c="dimmed">{request.imageFileName}</Text>
            </figure>
          ) : (
            <Group justify="center" c="dimmed" gap="xs" py="xl">
              <IconPhotoOff size={20} aria-hidden />
              <Text size="sm">No image attached</Text>
            </Group>
          )}
        </SimpleGrid>
      </SectionCard>
    </DetailPanels>
  </VisitorDetailLayout>;
}
