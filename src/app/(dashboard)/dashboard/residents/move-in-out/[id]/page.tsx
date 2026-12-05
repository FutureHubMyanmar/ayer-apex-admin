"use client";

import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider, SimpleGrid, Badge, Box } from "@mantine/core";
import { IconChevronLeft, IconUserPlus, IconUser, IconHome, IconCalendarEvent, IconActivity } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { useParams } from "next/navigation";


export default function MoveInOutDetailPage() {
  const { mounted } = useTranslation();
  const params = useParams();
  const id = params.id as string;

  const { data: found, isLoading } = useResourceItem("move-requests", id);
  const { update, busy } = useRecordActions("move-requests", id);
  const item: any = found;
  if (isLoading) return <DetailLoader />;

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved': return 'blue';
      case 'completed': return 'green';
      case 'rejected': return 'red';
      case 'pending': return 'yellow';
      default: return 'gray';
    }
  };

  const getTypeColor = (type: string) => {
    return type === 'Move In' ? 'green' : 'orange';
  };

  if (!mounted) return null;

  return (
    <Paper
      component="section"
      aria-labelledby="move-request-heading"
      w="100%"
      p={{ base: "md", sm: "xl" }}
      radius="sm"
      withBorder
      style={{
        minHeight: "calc(100dvh - var(--app-shell-header-offset, 0px) - 2 * var(--app-shell-padding, 0px))",
        display: "flex",
        flexDirection: "column",
        gap: "var(--mantine-spacing-lg)",
      }}
    >
      <Group justify="space-between">
        <Title order={2} id="move-request-heading">Move In / Move Out Request</Title>
        <Button 
          component={Link} 
          href="/dashboard/residents/move-in-out" 
          variant="subtle" 
          leftSection={<IconChevronLeft size={16} />}
          color="gray"
        >
          Back to List
        </Button>
      </Group>

      <Divider />

      {item ? (
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          <Group align="center" justify="space-between" mb="xl">
            <Group>
              <ThemeIcon size="xl" radius="md" color={getTypeColor(item.type)} variant="light">
                <IconUserPlus size={24} />
              </ThemeIcon>
              <Stack gap={0}>
                <Title order={3}>{item.type} Request</Title>
                <Text c="dimmed" size="sm">ID: {item.code}</Text>
              </Stack>
            </Group>
            <Badge color={getStatusColor(item.status)} variant="filled" size="lg">
              {item.status}
            </Badge>
          </Group>

          <Divider my="lg" />

          <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="lg">
            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="indigo" size="sm"><IconUser size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Resident Name</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.residentName}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="grape" size="sm"><IconHome size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Unit</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.unit}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="teal" size="sm"><IconCalendarEvent size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Date</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.date}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="cyan" size="sm"><IconActivity size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Current Status</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.status}</Text>
            </Box>
          </SimpleGrid>

          <Group justify="flex-end" mt="auto">
            {item.status === 'Pending' && (
              <>
                <Button variant="light" color="red" radius="md" loading={busy === "Rejected"} onClick={() => update({ status: "Rejected" }, { confirm: "Reject this move request?" })}>Reject</Button>
                <Button variant="light" color="blue" radius="md" loading={busy === "Approved"} onClick={() => update({ status: "Approved" })}>Approve</Button>
              </>
            )}
            {item.status === 'Approved' && (
              <Button variant="light" color="green" radius="md" loading={busy === "Completed"} onClick={() => update({ status: "Completed" })}>Mark as Completed</Button>
            )}
          </Group>
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">Request record not found.</Text>
      )}
    </Paper>
  );
}
