"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { useListFilters } from "@/components/crud/use-list-filters";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { downloadCsv } from "@/lib/client/csv";
import { useState } from "react";
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center } from "@mantine/core";
import {  IconLock, IconChevronLeft, IconSearch, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { appDayjs } from "@/lib/date-time";

export default function AccessLogsPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  

  const [activePage, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();

  

  const t = {
    en: {
      title: "Access Logs",
      subtitle: "Review user access logs and activity history.",
      back: "Back to User Management",
      comingSoon: "Access log tracking system is coming soon.",
    },
    mm: {
      title: "ဝင်ရောက်မှုမှတ်တမ်းများ",
      subtitle: "အသုံးပြုသူဝင်ရောက်မှုမှတ်တမ်းများနှင့် လုပ်ဆောင်ချက်မှတ်တမ်းများကို ပြန်လည်သုံးသပ်ပါ။",
      back: "အသုံးပြုသူစီမံခန့်ခွဲမှုစာမျက်နှာသို့ ပြန်သွားရန်",
      comingSoon: "ဝင်ရောက်မှုမှတ်တမ်းခြေရာခံစနစ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("access-logs");
  const mockData = crud.rows;

  const filters = useListFilters(mockData, {"user": "User", "action": "Action", "status": "Status"}, () => setPage(1), () => setSearch(""));
  const sortedData = mockData.filter((row) => filters.matches(row) && matchesResourceSearch(row, search, ["code", "user", "action", "ipAddress", "timestamp", "status"])).sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#b0163f">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button 
          component={Link} 
          href="/dashboard/user-management" 
          variant="subtle" 
          leftSection={<IconChevronLeft size={16} />}
          color="gray"
        >
          {t.back}
        </Button>
      </Group>

      
      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", ["user", "action"], "ipAddress", "timestamp", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        {filters.panel}
        <Group justify="flex-end" p="md">
          <Button
            variant="outline"
            color="#b0163f"
            radius="md"
            disabled={mockData.length === 0}
            onClick={() => downloadCsv(`access-logs-${appDayjs().format("YYYY-MM-DD")}.csv`, mockData)}
          >
            Export Logs
          </Button>
        </Group>

        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Log ID</span>
                    <Center>
                      {sortConfig?.key === 'code' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('user')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>User & Action</span>
                    <Center>
                      {sortConfig?.key === 'user' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('action')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>IP Address</span>
                    <Center>
                      {sortConfig?.key === 'action' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('ipAddress')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Timestamp</span>
                    <Center>
                      {sortConfig?.key === 'ipAddress' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">Status</Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(item.id)} /></Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700} c="dimmed">{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="indigo" radius="md">
                      <IconLock size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={600} c="dark">{item.user}</Text>
                      <Text size="xs" c="dimmed">{item.action}</Text>
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" c="dimmed">{item.ipAddress}</Text>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" c="dimmed">{item.timestamp}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge 
                    variant="light" 
                    color={
                      item.status === 'Success' ? 'green' : 
                      item.status === 'Warning' ? 'orange' : 'red'
                    } 
                    fw={700}
                  >
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon variant="subtle" color="gray" title="View" onClick={() => crud.openView(item, { editable: false })}><IconEye size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {sortedData.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, sortedData.length)} of {sortedData.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(sortedData.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
