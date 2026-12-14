"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider, SimpleGrid, Box, Badge } from "@mantine/core";
import { IconArrowLeft, IconUserPlus, IconUser, IconHome, IconCalendarEvent, IconCheck, IconX, IconEdit } from "@tabler/icons-react";
import visitorStyles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";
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
    <Stack gap="xl">
      <VisitorBreadcrumb items={[{ label: "Resident", href: "/dashboard/overview/residents" }, { label: "Move In / Move Out", href: "/dashboard/residents/move-in-out" }, { label: "Details" }]} />
    <SectionCard title="Move Request Information" variant="detail" icon={<IconUserPlus size={18} />} iconTone="pink">
      <Group justify="space-between">
        <Title order={1} id="move-request-heading">Move In / Move Out Request</Title>
        <Button 
          component={Link} 
          href="/dashboard/residents/move-in-out" 
          variant="subtle" 
          leftSection={<IconArrowLeft size={16} aria-hidden="true" />}
          color="gray"
          radius="md"
        >
          Back to List
        </Button>
        {item && <Button component={Link} href={`/dashboard/residents/move-in-out/${encodeURIComponent(id)}/edit`} className={visitorStyles.editButton} leftSection={<IconEdit size={16} />}>Edit Request</Button>}
      </Group>

      <Divider />

      {item ? (
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          <Group align="center">
            <ThemeIcon size="xl" radius="md" color={getTypeColor(item.type)} variant="light">
              <IconUserPlus size={24} />
            </ThemeIcon>
            <Stack gap={0}>
              <Group gap="xs">
                <Title order={3}>{item.type} Request</Title>
                <Badge size="md" variant="light" color={getStatusColor(item.status)}>{item.status}</Badge>
              </Group>
              <Text c="dimmed" size="sm">ID: {item.code}</Text>
            </Stack>
          </Group>

          <Divider />

          <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="lg">
            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="indigo" size="sm"><IconUser size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Resident Name</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.residentName}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="grape" size="sm"><IconHome size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Unit</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.unit}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="teal" size="sm"><IconCalendarEvent size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Date</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.date}</Text>
            </Box>

          </SimpleGrid>

          <Group justify="flex-end" mt="auto">
            {item.status === 'Pending' && (
              <>
                <Button variant="light" color="red" radius="md" leftSection={<IconX size={16} aria-hidden="true" />} loading={busy === "Rejected"} onClick={() => update({ status: "Rejected" }, { confirm: "Reject this move request?" })}>Reject</Button>
                <Button color="#b0163f" radius="md" leftSection={<IconCheck size={16} aria-hidden="true" />} loading={busy === "Approved"} onClick={() => update({ status: "Approved" })}>Approve</Button>
              </>
            )}
            {item.status === 'Approved' && (
              <Button color="green" radius="md" leftSection={<IconCheck size={16} aria-hidden="true" />} loading={busy === "Completed"} onClick={() => update({ status: "Completed" })}>Mark as Completed</Button>
            )}
          </Group>
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">Request record not found.</Text>
      )}
    </SectionCard>
    </Stack>
  );
}
