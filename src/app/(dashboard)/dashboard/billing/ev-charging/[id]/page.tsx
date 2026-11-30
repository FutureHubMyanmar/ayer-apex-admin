"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconChevronLeft } from "@tabler/icons-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";

type Bill = { chargingNo: string; resident: boolean; vehicleNo: string; chargerNo: string; startTime: string; endTime: string | null; energy: number; amount: number; status: string };

export default function EvChargingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: bill, isLoading, error } = useQuery({
    queryKey: ["ev-charging", id],
    queryFn: () => api<Bill>(`/api/ev-charging/${encodeURIComponent(id)}`),
    enabled: !!id,
  });
  const fields = bill ? [
    ["Charging No.", bill.chargingNo], ["Resident", bill.resident ? "Yes" : "No"],
    ["Vehicle No.", bill.vehicleNo], ["Charger No.", bill.chargerNo],
    ["Start Time", appDayjs(bill.startTime).format("YYYY-MM-DD HH:mm")],
    ["End Time", bill.endTime ? appDayjs(bill.endTime).format("YYYY-MM-DD HH:mm") : "—"],
    ["Energy Used (kWh)", bill.energy.toFixed(2)], ["Amount", `${bill.amount.toLocaleString()} MMK`],
  ] : [];

  return <Stack gap="xl" p="md" maw={1000} mx="auto">
    <Group justify="space-between">
      <Title order={2} c="#014F86">EV Charging Bill Details</Title>
      <Button component={Link} href="/dashboard/billing/ev-charging" variant="subtle" color="gray" leftSection={<IconChevronLeft size={16} />}>Back to List</Button>
    </Group>
    <Paper p="xl" radius="md" withBorder shadow="sm">
      {isLoading ? <Text c="dimmed">Loading record...</Text> : error || !bill ?
        <Text c="dimmed">{error instanceof ApiError && error.status === 404 ? "Record not found." : "Could not load EV charging record."}</Text> :
        <Stack gap="xl">
          <Group justify="space-between"><Title order={3}>{bill.chargingNo}</Title><Badge size="lg" variant="light" color={bill.status === "Completed" ? "green" : bill.status === "Charging" ? "blue" : "gray"}>{bill.status}</Badge></Group>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl">
            {fields.map(([label, value]) => <div key={label}><Text size="xs" fw={700} c="dimmed" tt="uppercase">{label}</Text><Text fw={500} mt={4}>{value}</Text></div>)}
          </SimpleGrid>
        </Stack>}
    </Paper>
  </Stack>;
}
