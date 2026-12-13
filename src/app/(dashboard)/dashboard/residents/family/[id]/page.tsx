"use client";

import { EditRecordButton } from "@/components/crud/edit-record-button";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { Anchor, Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider, SimpleGrid, Box, Avatar, Badge } from "@mantine/core";
import { IconArrowLeft, IconUser, IconHome, IconCalendarEvent, IconId, IconEdit, IconTrash } from "@tabler/icons-react";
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
    <Stack gap="xl">
      <VisitorBreadcrumb items={[{ label: "Resident", href: "/dashboard/overview/residents" }, { label: "Family Members", href: "/dashboard/residents/family" }, { label: "Details" }]} />
    <Paper
      component="section"
      aria-labelledby="family-member-details-heading"
      w="100%"
      p={{ base: "md", sm: "xl" }}
      radius="md"
      withBorder
      shadow="sm"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mantine-spacing-lg)",
      }}
    >
      <Group justify="space-between">
        <Title order={1} id="family-member-details-heading">Family Member Details</Title>
        <Button 
          component={Link} 
          href="/dashboard/residents/family" 
          variant="subtle" 
          leftSection={<IconArrowLeft size={16} aria-hidden="true" />}
          color="gray"
          radius="md"
        >
          Back to Family Members
        </Button>
      </Group>

      <Divider />

      {item ? (
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          <Group align="flex-start">
            <Avatar size="xl" radius="md" color="cyan">{item.name.charAt(0)}</Avatar>
            <Stack gap="xs" style={{ flex: 1 }}>
              <Group gap="xs">
                <Title order={3}>{item.name}</Title>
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
                <Text size="sm" fw={400} c="dimmed">Primary Resident</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.primaryResident}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="grape" size="sm"><IconHome size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Assigned Unit</Text>
              </Group>
              {unitId ? (
                <Anchor component={Link} href={`/dashboard/units/${encodeURIComponent(unitId)}`} fw={500} ml={34}>{item.unit}</Anchor>
              ) : <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.unit || "—"}</Text>}
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="cyan" size="sm"><IconId size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Relation</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.relation}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="teal" size="sm"><IconCalendarEvent size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Age</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.age} years old</Text>
            </Box>
          </SimpleGrid>

          <Divider />

          <Group justify="flex-end" mt="auto">
            <EditRecordButton resource="family-members" row={item} color="#b0163f" radius="md" leftSection={<IconEdit size={16} aria-hidden="true" />}>Edit Member</EditRecordButton>
            <Button variant="light" color="red" radius="md" leftSection={<IconTrash size={16} aria-hidden="true" />} loading={busy === "delete"} onClick={() => remove({ confirm: `Remove ${item.name} from the family members?`, success: "Family member removed", redirect: "/dashboard/residents/family" })}>Remove Member</Button>
          </Group>
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">Family member record not found.</Text>
      )}
    </Paper>
    </Stack>
  );
}
