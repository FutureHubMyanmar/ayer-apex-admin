"use client";
import { ExportSelectAll, ExportSelectRow, ExportSelectionProvider } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";


import { cancelButtonProps } from "@/components/crud/form-action-props";

import { useState } from "react";
import { TextInput, Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, Badge, FileButton, Alert, SimpleGrid } from "@mantine/core";
import { IconChevronLeft, IconUpload, IconAlertTriangle } from "@tabler/icons-react";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";
import { useResourceList } from "@/lib/client/use-resource";
import { api } from "@/lib/client/api";

export default function BackupPage() {
  const { lang } = useTranslation();
  const qc = useQueryClient();
  const [restoring, setRestoring] = useState(false);
  const { rows: logs } = useResourceList("access-logs");
  const [query, setQuery] = useState("");
  const dateRange = useListDateRange();
  const history = logs.filter(l => dateRange.matches(l.timestamp) && /backup/i.test(l.action) && [l.code, l.action, l.user, l.timestamp, l.status].some(v => String(v).toLowerCase().includes(query.trim().toLowerCase())));

  const t = {
    en: {
      title: "Backup",
      subtitle: "Manage data backups and restoration points.",
      back: "Back to Settings",
      download: "Download Backup",
      downloadDesc: "Export every record (including uploaded documents) as a single JSON file.",
      restore: "Restore from File",
      restoreDesc: "Replace ALL current data with the contents of a backup file.",
      history: "Backup History",
    },
    mm: {
      title: "ဒေတာသိမ်းဆည်းမှု",
      subtitle: "ဒေတာသိမ်းဆည်းမှုများနှင့် ပြန်လည်ရယူခြင်းအမှတ်များကို စီမံခန့်ခွဲပါ။",
      back: "ဆက်တင်များစာမျက်နှာသို့ ပြန်သွားရန်",
      download: "Backup ဒေါင်းလုဒ်လုပ်ရန်",
      downloadDesc: "မှတ်တမ်းအားလုံးကို JSON ဖိုင်တစ်ခုအဖြစ် ထုတ်ယူပါ။",
      restore: "ဖိုင်မှ ပြန်လည်ရယူရန်",
      restoreDesc: "လက်ရှိဒေတာအားလုံးကို Backup ဖိုင်ဖြင့် အစားထိုးပါမည်။",
      history: "Backup မှတ်တမ်း",
    },
  }[lang === "mm" ? "mm" : "en"];

  const restore = (file: File | null) => {
    if (!file) return;
    modals.openConfirmModal({
      cancelProps: cancelButtonProps,
      title: "Restore backup?",
      centered: true,
      children: (
        <Text size="sm">
          All current data will be <b>permanently replaced</b> with the contents of <b>{file.name}</b>. Download a backup first if you may need the current data.
        </Text>
      ),
      labels: { confirm: "Restore", cancel: "Cancel" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        setRestoring(true);
        try {
          await api("/api/backup", { method: "POST", body: await file.text(), headers: { "Content-Type": "application/json" } });
          await qc.invalidateQueries();
          notifications.show({ color: "green", title: "Restored", message: "The backup was restored." });
        } catch (e) {
          notifications.show({ color: "red", title: "Restore failed", message: (e as Error).message });
        } finally {
          setRestoring(false);
        }
      },
    });
  };

  return (
    <Stack gap="xl" p="md">
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#b0163f">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button component={Link} href="/dashboard/settings" variant="subtle" leftSection={<IconChevronLeft size={16} />} color="gray">
          {t.back}
        </Button>
      </Group>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Paper p="xl" radius="md" withBorder shadow="sm">
          <Group mb="md">
            <ThemeIcon size="lg" variant="light" color="red" radius="md"><IconUpload size={20} /></ThemeIcon>
            <Text fw={700}>{t.restore}</Text>
          </Group>
          <Alert color="red" variant="light" icon={<IconAlertTriangle size={16} />} mb="lg">{t.restoreDesc}</Alert>
          <FileButton onChange={restore} accept="application/json">
            {(props) => (
              <Button {...props} color="red" variant="light" leftSection={<IconUpload size={16} />} loading={restoring}>
                {t.restore}
              </Button>
            )}
          </FileButton>
        </Paper>
      </SimpleGrid>

      <ExportSelectionProvider><Paper p="md" radius="md" withBorder shadow="sm">
        <Group justify="space-between" mb="md"><Text fw={700}>{t.history}</Text>
          <TextInput placeholder="Filter backup history" aria-label="Filter backup history" value={query} onChange={e => setQuery(e.currentTarget.value)} />
          <ListExportButtons title={t.history} source={{ rows: history, columns: ["code", "action", "user", "timestamp", "status"] }} /></Group>
        <SimpleGrid cols={{ base: 1, sm: 2 }} mb="md"><ListDateFields range={dateRange} /></SimpleGrid>
        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={history.map(record => String(record.id))} /></Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Log ID</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Action</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">User</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Time</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {history.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(item.id)} /></Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}><Text size="sm" fw={700}>{item.code}</Text></Table.Td>
                <Table.Td>{item.action}</Table.Td>
                <Table.Td>{item.user}</Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>{item.timestamp}</Table.Td>
                <Table.Td>
                  <Badge variant="light" color={item.status === "Success" ? "green" : "red"} fw={700}>{item.status}</Badge>
                </Table.Td>
              </Table.Tr>
            ))}
            {history.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6}><Text ta="center" c="dimmed" size="sm" py="md">No backups yet.</Text></Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
      </Paper></ExportSelectionProvider>
    </Stack>
  );
}
