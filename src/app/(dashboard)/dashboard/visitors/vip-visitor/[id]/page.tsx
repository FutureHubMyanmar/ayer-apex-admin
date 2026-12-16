"use client";

import Link from "next/link";
import { Badge, Divider, Group, Image, Paper, SimpleGrid, Stack, Text, Title, UnstyledButton } from "@mantine/core";
import { IconArrowLeft, IconPhotoOff } from "@tabler/icons-react";
import { useResourceItem } from "@/lib/client/use-resource";

export default function VipRequestDetail({ params }: { params: { id: string } }) {
  const { data: request, isLoading, isError } = useResourceItem("maintenance-requests", params.id);
  const back = (
    <UnstyledButton component={Link} href="/dashboard/visitors/vip-visitor" c="dimmed">
      <Group gap="xs">
        <IconArrowLeft size={16} aria-hidden />
        <Text size="sm">Back to VIP Visitor</Text>
      </Group>
    </UnstyledButton>
  );

  if (isLoading) return <Text>Loading VIP request…</Text>;
  if (isError || request?._raw.category !== "VIP-Visitor") {
    return <Stack align="flex-start">{back}<Text>VIP request unavailable.</Text></Stack>;
  }

  const details = [
    ["Date and time", request.requestDateTime],
    ["Location", request.destination],
    ["Host", request.host],
    ["Priority", request.priority],
    ["Assigned staff", request.assignedStaff],
    ["Description", request.description],
  ];

  return (
    <Stack maw={1040} mx="auto" w="100%" gap="md" style={{ overflowWrap: "anywhere" }}>
      <Group>{back}</Group>
      <Paper withBorder radius="md" p={{ base: "md", sm: "xl" }}>
        <Group justify="space-between" align="center">
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Title order={1} size="h2">{request.visitorName || "VIP Visitor"}</Title>
            <Text size="sm" c="dimmed">Visitor ID · {request.code}</Text>
          </Stack>
          <Badge variant="light" color="gray" size="lg" tt="none">{request.status}</Badge>
        </Group>
        <Divider my="lg" />
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
          <dl style={{ margin: 0, display: "grid", gap: "1rem" }}>
            {details.map(([label, value]) => (
              <div key={label}>
                <Text component="dt" size="sm" c="dimmed">{label}</Text>
                <Text component="dd" m={0} fw={500}>{value || "—"}</Text>
              </div>
            ))}
          </dl>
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
      </Paper>
    </Stack>
  );
}
