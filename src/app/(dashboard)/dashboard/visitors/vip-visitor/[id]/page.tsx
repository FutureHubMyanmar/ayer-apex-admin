"use client";

import Link from "next/link";
import { Badge, Button, Group, Image, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import { useResourceItem } from "@/lib/client/use-resource";

export default function VipRequestDetail({ params }: { params: { id: string } }) {
  const { data: request, isLoading, isError } = useResourceItem("maintenance-requests", params.id);
  const back = <Button component={Link} href="/dashboard/visitors/vip-visitor" variant="subtle" leftSection={<IconArrowLeft size={16} />}>Back to VIP Visitor</Button>;

  if (isLoading) return <Text>Loading VIP request…</Text>;
  if (isError || request?._raw.category !== "VIP-Visitor") {
    return <Stack align="flex-start">{back}<Text>VIP request unavailable.</Text></Stack>;
  }

  return (
    <Stack>
      <Group justify="space-between">
        {back}
      </Group>
      <Group><Title order={2}>VIP Visitor</Title><Badge>{request.status}</Badge></Group>
      <Paper withBorder p="lg">
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Stack>
            <div><Text c="dimmed">Visitor ID</Text><Text>{request.code}</Text></div>
            <div><Text c="dimmed">Name</Text><Text>{request.visitorName || "–"}</Text></div>
            <div><Text c="dimmed">Host</Text><Text>{request.host ?? "-"}</Text></div>
            <div><Text c="dimmed">Location</Text><Text>{request.destination || "-"}</Text></div>
            <div><Text c="dimmed">Date</Text><Text>{request.requestDateTime}</Text></div>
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
