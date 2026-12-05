"use client";

import { EditRecordButton } from "@/components/crud/edit-record-button";
import { useResourceItem, useResourceList } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { Anchor, Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider, SimpleGrid, Badge, Box, Avatar } from "@mantine/core";
import { IconChevronLeft, IconUser, IconPhone, IconHome, IconCalendarEvent, IconBuilding } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { useParams } from "next/navigation";


export default function ResidentDetailPage() {
  const { mounted } = useTranslation();
  const params = useParams();
  const id = params.id as string;

  const { data: item, isLoading } = useResourceItem("residents", id);
  const family = useResourceList("family-members", { residentId: id }, !!item);
  const { remove, busy } = useRecordActions("residents", id);
  const unitId = item?._raw.unitId as string | null | undefined;
  const unitHref = unitId ? `/dashboard/units/${encodeURIComponent(unitId)}` : null;
  if (isLoading) return <DetailLoader />;

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active': return 'green';
      case 'inactive': return 'gray';
      default: return 'blue';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'owner': return 'blue';
      case 'tenant': return 'teal';
      default: return 'gray';
    }
  };

  if (!mounted) return null;

  return (
    <Paper
      component="section"
      aria-labelledby="resident-details-heading"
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
        <Title order={2} id="resident-details-heading">Resident Details</Title>
        <Button 
          component={Link} 
          href="/dashboard/residents/directory" 
          variant="subtle" 
          leftSection={<IconChevronLeft size={16} />}
          color="gray"
        >
          Back to Directory
        </Button>
      </Group>

      <Divider />

      {item ? (
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          <Group align="flex-start" mb="xl">
            <Avatar size="xl" radius="md" color="indigo">{item.name.charAt(0)}</Avatar>
            <Stack gap="xs" style={{ flex: 1 }}>
              <Group justify="space-between">
                <Title order={3}>{item.name}</Title>
                <Badge color={getStatusColor(item.status)} variant="light" size="lg">
                  {item.status}
                </Badge>
              </Group>
              <Text c="dimmed" size="sm">ID: {item.code}</Text>
              <Group gap="sm" mt={4}>
                <Badge color={getTypeColor(item.residentType)} variant="dot">{item.residentType}</Badge>
                {unitHref && <Badge component={Link} href={unitHref} color="blue" variant="outline" leftSection={<IconHome size={12} />}>{item.unit}</Badge>}
              </Group>
            </Stack>
          </Group>

          <Divider my="lg" />

          <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="lg">
            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="blue" size="sm"><IconPhone size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Contact Phone</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.phone}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="cyan" size="sm"><IconCalendarEvent size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Move In Date</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.moveInDate}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="indigo" size="sm"><IconUser size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Resident Type</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.residentType}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="grape" size="sm"><IconHome size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Assigned Unit</Text>
              </Group>
              {unitHref ? (
                <Anchor component={Link} href={unitHref} size="md" fw={500} ml={34} underline="never">{item.unit}</Anchor>
              ) : <Text size="md" fw={500} ml={34}>—</Text>}
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="blue" size="sm"><IconBuilding size={14} /></ThemeIcon>
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Tower</Text>
              </Group>
              <Text size="md" fw={500} ml={34}>{item.building}</Text>
            </Box>
          </SimpleGrid>

          <Divider my="lg" />

          <Stack gap="sm" mb="lg">
            <Title order={4}>Family Members</Title>
            {family.isLoading ? <Text size="sm" c="dimmed">Loading family members…</Text>
              : family.isError ? <Text size="sm" c="red">Unable to load family members.</Text>
              : family.rows.length === 0 ? <Text size="sm" c="dimmed">No family members recorded.</Text>
              : (
                <Box component="ul" m={0} p={0} style={{ listStyle: "none" }}>
                  {family.rows.map((member) => (
                    <Box component="li" key={member.id} py="xs" style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}>
                      <Group justify="space-between" gap="xs">
                        <div>
                          <Anchor component={Link} href={`/dashboard/residents/family/${encodeURIComponent(member.id)}`} fw={600}>
                            {member.name}
                          </Anchor>
                          <Text size="sm" c="dimmed">{member.relation}{typeof member.age === "number" ? ` · ${member.age} years old` : ""}</Text>
                        </div>
                        <Badge variant="light" color={getStatusColor(member.status)}>{member.status}</Badge>
                      </Group>
                    </Box>
                  ))}
                </Box>
              )}
          </Stack>

          <Group justify="flex-end" mt="auto">
            <EditRecordButton resource="residents" row={item} variant="light" color="blue" radius="md">Edit Resident</EditRecordButton>
            <Button variant="light" color="red" radius="md" loading={busy === "delete"} onClick={() => remove({ confirm: `Remove ${item.name} from the residents list? Their bills and history stay on record.`, success: "Resident removed", redirect: "/dashboard/residents/directory" })}>Remove Resident</Button>
          </Group>
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">Resident record not found.</Text>
      )}
    </Paper>
  );
}
