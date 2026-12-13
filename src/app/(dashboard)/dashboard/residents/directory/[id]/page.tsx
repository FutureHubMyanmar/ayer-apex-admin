"use client";

import { EditRecordButton } from "@/components/crud/edit-record-button";
import { useResourceItem, useResourceList } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useRecordActions } from "@/components/crud/record-actions";
import { Anchor, Title, Text, Stack, Paper, Group, ThemeIcon, Button, Divider, SimpleGrid, Box, Avatar, Badge } from "@mantine/core";
import { IconArrowLeft, IconUser, IconPhone, IconHome, IconCalendarEvent, IconBuilding, IconEdit, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { useParams } from "next/navigation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "./resident-detail.module.css";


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

  if (!mounted) return null;

  return (
    <div className={styles.page}>
    <VisitorBreadcrumb items={[{ label: "Resident", href: "/dashboard/overview/residents" }, { label: "Resident List", href: "/dashboard/residents/directory" }, { label: "Details" }]} />
    <Group justify="space-between" className={styles.heading}>
      <Title order={1} id="resident-details-heading">Resident Details</Title>
      <Button component={Link} href="/dashboard/residents/directory" variant="subtle" color="gray" leftSection={<IconArrowLeft size={16} aria-hidden="true" />} radius="md">Back to Directory</Button>
    </Group>
    <Paper
      component="section"
      aria-labelledby="resident-details-heading"
      w="100%"
      p={{ base: "md", sm: "xl" }}
      radius="sm"
      withBorder
      className={styles.frame}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--mantine-spacing-lg)",
      }}
    >
      {item ? (
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          <Group align="flex-start">
            <Avatar size="xl" radius="md" color="indigo">{item.name.charAt(0)}</Avatar>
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
                <ThemeIcon variant="light" color="blue" size="sm"><IconPhone size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Contact Phone</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.phone}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="cyan" size="sm"><IconCalendarEvent size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Move In Date</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.moveInDate}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="indigo" size="sm"><IconUser size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Resident Type</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.residentType}</Text>
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="grape" size="sm"><IconHome size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Assigned Unit</Text>
              </Group>
              {unitHref ? (
                <Anchor component={Link} href={unitHref} size="md" fw={500} ml={34} underline="never">{item.unit}</Anchor>
              ) : <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>—</Text>}
            </Box>

            <Box>
              <Group gap="sm" mb={4}>
                <ThemeIcon variant="light" color="blue" size="sm"><IconBuilding size={14} /></ThemeIcon>
                <Text size="sm" fw={400} c="dimmed">Tower</Text>
              </Group>
              <Text size="sm" fw={500} c="light-dark(#253b4a, var(--mantine-color-text))" ml={34}>{item.building}</Text>
            </Box>
          </SimpleGrid>

          <Divider />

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
                        <Text size="sm" fw={600} c={`${getStatusColor(member.status)}.8`}>{member.status}</Text>
                      </Group>
                    </Box>
                  ))}
                </Box>
              )}
          </Stack>

          <Group justify="flex-end" mt="auto">
            <EditRecordButton resource="residents" row={item} className={styles.edit} radius="md" leftSection={<IconEdit size={16} aria-hidden="true" />}>Edit Resident</EditRecordButton>
            <Button variant="light" color="red" radius="md" leftSection={<IconTrash size={16} aria-hidden="true" />} loading={busy === "delete"} onClick={() => remove({ confirm: `Remove ${item.name} from the residents list? Their bills and history stay on record.`, success: "Resident removed", redirect: "/dashboard/residents/directory" })}>Remove Resident</Button>
          </Group>
        </Stack>
      ) : (
        <Text c="dimmed" ta="center" py="xl">Resident record not found.</Text>
      )}
    </Paper>
    </div>
  );
}
