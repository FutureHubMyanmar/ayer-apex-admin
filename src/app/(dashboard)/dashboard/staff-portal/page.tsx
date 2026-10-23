"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Container, Group, Loader, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconBell, IconCheck, IconPlayerPlay } from "@tabler/icons-react";
import { api } from "@/lib/client/api";

type RequestRow = Record<string, any> & { id: string; code: string };
type Notice = { id: string; title: string; message: string; readAt: string | null; createdAt: string; request?: { code: string; status: string } | null };

export default function StaffPortalPage() {
  const qc = useQueryClient();
  const requests = useQuery({
    queryKey: ["staff-requests"],
    queryFn: () => api<RequestRow[]>("/api/staff/requests"),
    refetchInterval: 30_000,
  });
  const notices = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<Notice[]>("/api/notifications"),
    refetchInterval: 30_000,
  });
  const update = useMutation({
    mutationFn: (values: { id: string; status: string }) => api("/api/staff/requests", { method: "PATCH", json: values }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-requests"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
  const markRead = useMutation({
    mutationFn: (id: string | null) => api("/api/notifications", { method: "PATCH", json: id ? { id } : {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  if (requests.isLoading || notices.isLoading) return <Container size="sm" py="xl"><Loader /></Container>;
  if (requests.error) return <Container size="sm" py="xl"><Text c="red">{(requests.error as Error).message}</Text></Container>;
  const rows = requests.data ?? [];
  const unread = (notices.data ?? []).filter((n) => !n.readAt);

  return (
    <Container size="sm" py={{ base: "sm", sm: "xl" }}>
      <Stack gap="lg">
        <Group justify="space-between" align="flex-start">
          <div><Title order={2} c="#014F86">Staff Portal</Title><Text c="dimmed" size="sm">Your assigned service requests</Text></div>
          <Badge leftSection={<IconBell size={14} />} size="lg" color={unread.length ? "red" : "gray"}>{unread.length} new</Badge>
        </Group>

        {unread.length > 0 && <Paper withBorder p="sm" radius="md"><Group justify="space-between"><Text fw={600}>New assignment</Text><Button size="xs" variant="subtle" onClick={() => markRead.mutate(null)}>Mark all read</Button></Group>{unread.slice(0, 3).map((n) => <Text key={n.id} size="sm" mt="xs">{n.message}</Text>)}</Paper>}

        {rows.length === 0 ? <Paper withBorder p="xl" ta="center"><Text c="dimmed">No requests assigned to you.</Text></Paper> : <SimpleGrid cols={{ base: 1, sm: 2 }}>
          {rows.map((row) => <Card key={row.id} withBorder shadow="sm" radius="md" padding="md">
            <Group justify="space-between" mb="xs"><Text fw={700}>{row.code}</Text><Badge color={row.status === "Completed" ? "green" : row.status === "In Progress" ? "blue" : "yellow"}>{row.status}</Badge></Group>
            <Text size="sm" fw={600}>{row.category} · Unit {row.unit}</Text>
            <Text size="sm" c="dimmed" mt="xs">{row.description}</Text>
            <Group mt="md">
              {row.status === "Pending" && <Button size="sm" leftSection={<IconPlayerPlay size={15} />} onClick={() => update.mutate({ id: row.id, status: "In Progress" })}>Start</Button>}
              {row.status === "In Progress" && <Button size="sm" color="green" leftSection={<IconCheck size={15} />} onClick={() => update.mutate({ id: row.id, status: "Completed" })}>Done</Button>}
              {row.status !== "Pending" && <Button size="xs" variant="subtle" onClick={() => markRead.mutate(unread.find((n) => n.request?.code === row.code)?.id ?? null)}>Clear notification</Button>}
            </Group>
          </Card>)}
        </SimpleGrid>}
      </Stack>
    </Container>
  );
}
