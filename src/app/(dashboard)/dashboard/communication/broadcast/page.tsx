"use client";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center, Box, SimpleGrid, Select, Modal, Divider, Tooltip } from "@mantine/core";
import {  IconMail, IconMessage, IconChevronLeft, IconSearch, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function BroadcastPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [channelFilter, setChannelFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewing, setViewing] = useState<Record<string, any> | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  

  const [activePage, setPage] = useState(1);
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();

  

  const t = {
    en: {
      title: "SMS / Email Broadcast",
      subtitle: "Send mass communications to residents via SMS or email.",
      back: "Back to Communication",
      comingSoon: "Broadcast messaging system is coming soon.",
    },
    mm: {
      title: "SMS / အီးမေးလ် ပေးပို့ခြင်း",
      subtitle: "နေထိုင်သူများထံ SMS သို့မဟုတ် အီးမေးလ်မှတစ်ဆင့် အစုလိုက်အပြုံလိုက် ဆက်သွယ်မှုများ ပေးပို့ပါ။",
      back: "ဆက်သွယ်ရေးစာမျက်နှာသို့ ပြန်သွားရန်",
      comingSoon: "အစုလိုက်အပြုံလိုက် မက်ဆေ့ချ်ပို့စနစ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("broadcasts");
  const mockData = crud.rows;

  const channels = Array.from(new Set(mockData.map(e => e.channel)));

  const filteredData = mockData.filter(item => {
    const matchesChannel = !channelFilter || item.channel === channelFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesSearch = !searchQuery || 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.code ?? "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchesChannel && matchesStatus && matchesSearch;
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  // Paginate the filtered rows; clamp the page when filters shrink the list
  const pageCount = Math.max(1, Math.ceil(sortedData.length / itemsPerPage));
  const page = Math.min(activePage, pageCount);
  const pageRows = sortedData.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  const statusColor = (status: string) => (status === "Sent" ? "green" : status === "Scheduled" ? "blue" : "gray");
  const ChannelIcon = ({ channel }: { channel: string }) => (
    <ThemeIcon size="md" variant="light" color={channel === "SMS" ? "teal" : "blue"} radius="md">
      {channel === "SMS" ? <IconMessage size={18} /> : <IconMail size={18} />}
    </ThemeIcon>
  );

  return (
    <Stack gap="xl" p="md">
      {crud.modal}
      <Modal opened={!!viewing} onClose={() => setViewing(null)} title={<Text fw={700}>{viewing?.code} · {viewing?.title}</Text>} centered size="lg">
        {viewing && (
          <Stack gap="sm">
            <Group gap="xs">
              <ChannelIcon channel={viewing.channel} />
              <Text size="sm">{viewing.channel}</Text>
              <Badge variant="light" color={statusColor(viewing.status)}>{viewing.status}</Badge>
            </Group>
            <SimpleGrid cols={2}>
              <div><Text size="xs" c="dimmed">Target Audience</Text><Text size="sm">{viewing.audience}</Text></div>
              <div><Text size="xs" c="dimmed">Date</Text><Text size="sm">{viewing.sentAt}</Text></div>
            </SimpleGrid>
            <Divider />
            <Text size="xs" c="dimmed">Message</Text>
            <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>{viewing.message || "-"}</Text>
            <Group justify="flex-end" mt="sm">
              <Button variant="default" onClick={() => setViewing(null)}>Close</Button>
              <Button color="#014F86" leftSection={<IconEdit size={16} />} onClick={() => { crud.openEdit(viewing as any); setViewing(null); }}>Edit</Button>
            </Group>
          </Stack>
        )}
      </Modal>
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#014F86">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Group gap="sm">
          <Button 
            component={Link} 
            href="/dashboard/communication" 
            variant="subtle" 
            leftSection={<IconChevronLeft size={16} />}
            color="gray"
          >
            {t.back}
          </Button>
          <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#014F86" radius="md">
            Add New
          </Button>
        </Group>
      </Group>

      
      <Paper p="md" radius="md" withBorder shadow="sm">
        <ListFilterPanel mb="xl"
          onReset={() => {
            setSearchQuery("");
            setChannelFilter(null);
            setStatusFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>Search Broadcast</Text>}
              placeholder="Search by ID or Title"
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Channel</Text>}
              placeholder="Select Channel"
              data={channels}
              value={channelFilter}
              onChange={(v) => { setChannelFilter(v); setPage(1); }}
              clearable
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={['Sent', 'Scheduled', 'Draft']}
              value={statusFilter}
              onChange={(v) => { setStatusFilter(v); setPage(1); }}
              clearable
              styles={{ input: { backgroundColor: 'white' } }}
            />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={860} mt="sm">
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#014F86">
            <Table.Tr>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Broadcast ID</span>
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
                <UnstyledButton onClick={() => handleSort('title')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Title & Channel</span>
                    <Center>
                      {sortConfig?.key === 'title' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('audience')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Target Audience</span>
                    <Center>
                      {sortConfig?.key === 'audience' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('sentAt')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Date</span>
                    <Center>
                      {sortConfig?.key === 'sentAt' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white" w={110}>Status</Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right" w={120}>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {pageRows.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6}>
                  <Text ta="center" c="dimmed" py="lg">{mockData.length === 0 ? 'No broadcasts yet. Click "Add New" to create one.' : "No broadcasts match the filters."}</Text>
                </Table.Td>
              </Table.Tr>
            )}
            {pageRows.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700}>{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm" wrap="nowrap">
                    <ChannelIcon channel={item.channel} />
                    <Stack gap={0}>
                      <Text size="sm" fw={500}>{item.title}</Text>
                      <Text size="xs" c="dimmed">Channel: {item.channel}</Text>
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{item.audience}</Text>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm">{item.sentAt}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge variant="light" color={statusColor(item.status)} fw={700} style={{ overflow: "visible" }}>
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <Tooltip label="View"><ActionIcon variant="subtle" color="gray" onClick={() => setViewing(item)}><IconEye size={16} /></ActionIcon></Tooltip>
                    <Tooltip label="Edit"><ActionIcon variant="subtle" color="blue" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon></Tooltip>
                    <Tooltip label="Delete"><ActionIcon variant="subtle" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon></Tooltip>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            {sortedData.length === 0 ? "No entries" : `Showing ${(page - 1) * itemsPerPage + 1} to ${Math.min(page * itemsPerPage, sortedData.length)} of ${sortedData.length} entries`}
          </Text>
          <Pagination total={pageCount} value={page} onChange={setPage} color="#014F86" />
        </Group>
      
      </Paper>
    </Stack>
  );
}
