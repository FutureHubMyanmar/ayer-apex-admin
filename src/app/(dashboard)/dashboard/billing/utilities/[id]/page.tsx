"use client";

import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { Badge, Box, Button, Grid, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";

function DashedLine() {
  return <Box aria-hidden="true" w="100%" h={1} style={{ flexShrink: 0, backgroundImage: "repeating-linear-gradient(to right, #ced4da 0 7px, transparent 7px 11px)" }} />;
}

export default function UtilityBillDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: item, isLoading } = useResourceItem("utility-bills", id);
  const fields = item ? [
    ["Utility type", item.type], ["Unit", item.unit], ["Resident", item.resident],
    ["Meter reading", item.reading], ["Month", item.month], ["Due date", item.dueDate],
  ] : [];
  const status = String(item?.status ?? "");
  const statusColor = status.toLowerCase() === "paid" ? "green" : status.toLowerCase() === "overdue" ? "red" : status.toLowerCase() === "unpaid" ? "orange" : "gray";
  const value = (v: unknown) => v == null || v === "" ? "—" : String(v);

  return <Stack gap="lg" p={{ base: "sm", sm: "md" }} maw={1000} mx="auto">
    <Group justify="space-between" align="flex-start">
      <Stack gap={4}>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>Utility Bills</Text>
        <Title order={3} fw={600} c="#123b59">Utility bill details</Title>
      </Stack>
      <Button component={Link} href="/dashboard/billing/utilities" variant="subtle" color="gray" leftSection={<IconArrowLeft size={16} />} px={0}>Back to Utility Bills</Button>
    </Group>
    {isLoading ? <DetailLoader /> : !item ?
      <Paper p="xl" withBorder><Text c="dimmed">Record not found.</Text></Paper> :
      <Stack gap="md">
        <Paper radius="md" withBorder style={{ overflow: "hidden" }}>
          <Group justify="space-between" align="flex-start" p="xl" gap="md">
            <Stack gap={4}><Text size="xs" fw={600} c="dimmed" tt="uppercase" lts={0.7}>Utility ID</Text><Text size="md" fw={600} c="#123b59">{value(item.code)}</Text></Stack>
            <Badge size="md" variant="light" color={statusColor}>{status || "Unknown"}</Badge>
          </Group>
          <Box mx="xl"><DashedLine /></Box>
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing={0}>
            {[["Utility type", item.type], ["Total amount", item.amount], ["Due date", item.dueDate]].map(([label, field]) =>
              <Box p="xl" key={String(label)}><Text size="sm" c="dimmed">{String(label)}</Text><Text size="md" fw={500} c="#123b59" mt="xs">{value(field)}</Text></Box>)}
          </SimpleGrid>
        </Paper>
        <Grid gutter="md">
          <Grid.Col span={{ base: 12, md: 7 }}>
            <Paper radius="md" withBorder h="100%">
              <Stack p="xl" gap="lg">
                <Text size="md" fw={600} c="#123b59">Bill information</Text>
                <DashedLine />
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xl">
                  {fields.map(([label, field]) => <div key={String(label)}><Text size="sm" c="dimmed">{String(label)}</Text><Text size="sm" fw={500} c="#253b4a" mt={5}>{value(field)}</Text></div>)}
                </SimpleGrid>
              </Stack>
            </Paper>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 5 }}>
            <Paper radius="md" withBorder h="100%" p="xl">
              <Stack gap="lg">
                <Text size="md" fw={600} c="#123b59">Billing summary</Text>
                <DashedLine />
                <Group justify="space-between"><Text size="sm" c="dimmed">Utility type</Text><Text size="sm" fw={500} c="#123b59">{value(item.type)}</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">Month</Text><Text size="sm" fw={500} c="#123b59">{value(item.month)}</Text></Group>
                <DashedLine />
                <Group justify="space-between"><Text size="sm" fw={600} c="#123b59">Total amount</Text><Text size="sm" fw={600} c="#123b59">{value(item.amount)}</Text></Group>
              </Stack>
            </Paper>
          </Grid.Col>
        </Grid>
      </Stack>}
  </Stack>;
}
