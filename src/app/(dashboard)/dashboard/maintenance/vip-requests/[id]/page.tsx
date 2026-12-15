"use client";

import Link from "next/link";
import { Badge, Button, Group, Image, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import { useResourceItem } from "@/lib/client/use-resource";
import { useServiceAccess } from "@/components/maintenance/service-access";

export default function VipRequestDetail({ params }: { params: { id: string } }) {
  const { data: request, isLoading, isError } = useResourceItem("maintenance-requests", params.id);
  const { canManage } = useServiceAccess();
  const back = <Button component={Link} href="/dashboard/maintenance/vip-requests" variant="subtle" leftSection={<IconArrowLeft size={16} />}>Back to VIP Requests</Button>;

  if (isLoading) return <Text>Loading VIP request…</Text>;
  if (isError || request?._raw.category !== "VIP-Visitor") {
    return <Stack align="flex-start">{back}<Text>VIP request unavailable.</Text></Stack>;
  }

  return (
    <Stack>
      <Group justify="space-between">
        {back}
        {canManage && <Button component={Link} href={`/dashboard/maintenance/${params.id}`} variant="light">Manage request</Button>}
      </Group>
      <Group><Title order={2}>VIP Request {request.code}</Title><Badge>{request.status}</Badge></Group>
      <Paper withBorder p="lg">
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Stack>
            <div><Text c="dimmed">Unit</Text><Text>{request.unit}</Text></div>
            <div><Text c="dimmed">Requested at</Text><Text>{request.requestDateTime}</Text></div>
            <div><Text c="dimmed">Priority</Text><Text>{request.priority}</Text></div>
            <div><Text c="dimmed">Assigned staff</Text><Text>{request.assignedStaff}</Text></div>
            <div><Text c="dimmed">Description</Text><Text>{request.description}</Text></div>
          </Stack>
          <Stack>
            <Text c="dimmed">Visitor image</Text>
            {request.imageFileName ? <>
              <Image src={`/api/vip-requests/${params.id}/image`} alt={`Visitor image for ${request.code}`} fit="contain" h={260} fallbackSrc="/ayar-apex-icon.svg" />
              <Text size="sm">{request.imageFileName}</Text>
            </> : <Text>No image attached.</Text>}
          </Stack>
        </SimpleGrid>
      </Paper>
    </Stack>
  );
}
