"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge, Box, Button, Grid, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";

type Bill = { chargingNo: string; resident: boolean; vehicleNo: string; chargerNo: string; startTime: string; endTime: string | null; energy: number; amount: number; paymentMethod: string | null; status: string };

function DashedLine() {
  return <Box aria-hidden="true" w="100%" h={1} style={{ flexShrink: 0, backgroundImage: "repeating-linear-gradient(to right, #ced4da 0 7px, transparent 7px 11px)" }} />;
}

export default function EvChargingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: bill, isLoading, error } = useQuery({
    queryKey: ["ev-charging", id],
    queryFn: () => api<Bill>(`/api/ev-charging/${encodeURIComponent(id)}`),
    enabled: !!id,
    staleTime: 30_000,
  });
  const fields = bill ? [
    ["Resident", bill.resident ? "Yes" : "No"],
    ["Vehicle No.", bill.vehicleNo], ["Charger No.", bill.chargerNo],
    ["Start Time", appDayjs(bill.startTime).format("YYYY-MM-DD HH:mm")],
    ["End Time", bill.endTime ? appDayjs(bill.endTime).format("YYYY-MM-DD HH:mm") : "—"],
  ] : [];
  const durationMinutes = bill?.endTime ? appDayjs(bill.endTime).diff(appDayjs(bill.startTime), "minute") : null;
  const duration = durationMinutes !== null && durationMinutes >= 0 ? `${Math.floor(durationMinutes / 60)}h ${durationMinutes % 60}m` : "—";
  if (bill) fields.push(["Duration", duration]);

  return <Stack gap="lg" p={{ base: "sm", sm: "md" }} maw={1000} mx="auto">
    <Group justify="space-between" align="flex-start">
    <Stack gap={4}>
      <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>EV Charging</Text>
      <Title order={3} fw={600} c="#123b59">Charging details</Title>
    </Stack>
    <Button component={Link} href="/dashboard/billing/ev-charging" variant="subtle" color="gray" leftSection={<IconArrowLeft size={16} />} px={0}>Back to EV Charging Bills</Button>
    </Group>
    {isLoading ? <Paper p="xl" withBorder><Text c="dimmed">Loading record...</Text></Paper> : error || !bill ?
      <Paper p="xl" withBorder><Text c="dimmed">{error instanceof ApiError && error.status === 404 ? "Record not found." : "Could not load EV charging record."}</Text></Paper> :
        <Stack gap="md">
          <Paper radius="md" withBorder style={{ overflow: "hidden" }}>
          <Group justify="space-between" align="flex-start" p="xl" gap="md">
            <Stack gap={4}><Text size="xs" fw={600} c="dimmed" tt="uppercase" lts={0.7}>Charging No.</Text><Text size="md" fw={600} c="#123b59">{bill.chargingNo}</Text></Stack>
            <Badge size="md" variant="light" color={bill.status === "Completed" ? "green" : bill.status === "Charging" ? "blue" : "gray"}>{bill.status}</Badge>
          </Group>
          <Box mx="xl" aria-hidden="true" h={1} style={{ backgroundImage: "repeating-linear-gradient(to right, #ced4da 0 7px, transparent 7px 11px)" }} />
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing={0}>
            <Box p="xl"><Text size="sm" c="dimmed">Energy used</Text><Group gap={6} align="baseline" mt="xs"><Text size="md" fw={500} c="#123b59">{bill.energy.toFixed(2)}</Text><Text size="sm" c="dimmed">kWh</Text></Group></Box>
            <Box p="xl"><Text size="sm" c="dimmed">Total amount</Text><Group gap={6} align="baseline" mt="xs"><Text size="md" fw={500} c="#123b59">{bill.amount.toLocaleString()}</Text><Text size="sm" c="dimmed">MMK</Text></Group></Box>
            <Box p="xl"><Text size="sm" c="dimmed">Duration</Text><Text size="md" fw={500} c="#123b59" mt="xs">{duration}</Text></Box>
          </SimpleGrid>
          </Paper>
          <Grid gutter="md">
          <Grid.Col span={{ base: 12, md: 7 }}>
          <Paper radius="md" withBorder h="100%">
          <Stack p="xl" gap="lg">
            <Text size="md" fw={600} c="#123b59">Session information</Text>
            <Box aria-hidden="true" h={1} style={{ backgroundImage: "repeating-linear-gradient(to right, #ced4da 0 7px, transparent 7px 11px)" }} />
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xl">
              {fields.map(([label, value]) => <div key={label}><Text size="sm" c="dimmed">{label}</Text><Text size="sm" fw={500} c="#253b4a" mt={5}>{value}</Text></div>)}
            </SimpleGrid>
          </Stack>
          </Paper>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 5 }}>
            <Paper radius="md" withBorder h="100%" p="xl">
              <Stack gap="lg"><Text size="md" fw={600} c="#123b59">Billing summary</Text>
                <DashedLine />
                <Group justify="space-between"><Text size="sm" c="dimmed">Energy used</Text><Text size="sm" fw={500} c="#123b59">{bill.energy.toFixed(2)} kWh</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">Average cost per kWh</Text><Text size="sm" fw={500} c="#123b59">{bill.energy > 0 ? `${(bill.amount / bill.energy).toLocaleString(undefined, { maximumFractionDigits: 2 })} MMK / kWh` : "—"}</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">Payment method</Text><Text size="sm" fw={500} c="#123b59">{bill.paymentMethod ?? "Not recorded"}</Text></Group>
                <DashedLine />
                <Group justify="space-between"><Text size="sm" fw={600} c="#123b59">Total amount</Text><Text size="sm" fw={600} c="#123b59">{bill.amount.toLocaleString()} MMK</Text></Group>
              </Stack>
            </Paper>
          </Grid.Col>
          </Grid>
        </Stack>}
  </Stack>;
}
