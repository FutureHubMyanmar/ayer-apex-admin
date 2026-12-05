"use client";

import { EditRecordButton } from "@/components/crud/edit-record-button";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { Anchor, Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider, SimpleGrid, Badge, Box, Avatar } from "@mantine/core";
import { IconChevronLeft, IconUser, IconHome, IconCalendarEvent, IconId } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { useParams } from "next/navigation";


export default function FamilyMemberDetailPage() {
  const { mounted } = useTranslation();
  const params = useParams();
  const id = params.id as string;

  const { data: found, isLoading } = useResourceItem("family-members", id);
  const { remove, busy } = useRecordActions("family-members", id);
  const item: any = found;
  const unitId = item?.unitId as string | null | undefined;
  if (isLoading) return <DetailLoader />;

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active': return 'green';
      case 'inactive': return 'gray';
      default: return 'blue';
    }
  };

  if (!mounted) return null;

  return (
    <Paper
      component="section"
      aria-labelledby="family-member-details-heading"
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
        <Title order={2} id="family-member-details-heading">Family Member Details</Title>
        <Button 
          component={Link} 
          href="/dashboard/residents/family" 
          variant="subtle" 
          leftSection={<IconChevronLeft size={16} />}
          color="gray"
        >
          Back to Family Members
        </Button>
      </Group>

      <Divider />

      {item ? (
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          <Group align="flex-start" mb="xl">
            <Avatar size="xl" radius="md" color="cyan">{item.name.charAt(0)}</Avatar>
            <Stack gap="xs" style={{ flex: 1 }}>
              <Group justify="space-between">
                <Title order={3}>{item.name}</Title>
                <Badge color={getStatusColor(item.status)} variant="light" size="lg">
                  {item.status}
                </Badge>
              </Group>
              <Text c="dimmed" size="sm">ID: {item.code}</Text>
              <Group gap="sm" mt={4}>
                <Badge color="cyan" variant="dot">{item.relation}</Badge>
                <Badge color="gray" variant="outline" leftSection={<IconHome size={12} />}>{item.unit}</Badge>
              </Group>
            </Stack>
          </Group>

          <Divider my="lg" />

          <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="lg">
            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="indigo" size="sm"><IconUser size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Primary Resident</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.primaryResident}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="grape" size="sm"><IconHome size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Assigned Unit</Text>
              </Group>
              {unitId ? (
                <Anchor component={Link} href={`/dashboard/units/${encodeURIComponent(unitId)}`} fw={500} ml={34}>{item.unit}</Anchor>
              ) : <Text size="md" fw={500} ml={34}>—</Text>}
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="cyan" size="sm"><IconId size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Relation</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.relation}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="teal" size="sm"><IconCalendarEvent size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Age</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.age} years old</Text>
            </Box>
          </SimpleGrid>

          <Divider my="lg" />

          <Group justify="flex-end" mt="auto">
            <EditRecordButton resource="family-members" row={item} variant="light" color="blue" radius="md">Edit Member</EditRecordButton>
            <Button variant="light" color="red" radius="md" loading={busy === "delete"} onClick={() => remove({ confirm: `Remove ${item.name} from the family members?`, success: "Family member removed", redirect: "/dashboard/residents/family" })}>Remove Member</Button>
          </Group>
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">Family member record not found.</Text>
      )}
    </Paper>
  );
}
