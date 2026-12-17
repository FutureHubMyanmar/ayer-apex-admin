"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconFileText, IconChevronLeft, IconSearch, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function NoticesPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [audienceFilter, setAudienceFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  

  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();

  

  const t = {
    en: {
      title: "Notices",
      subtitle: "Publish and manage official notices for all residents.",
      back: "Back to Communication",
      comingSoon: "Notice management system is coming soon.",
    },
    mm: {
      title: "အသိပေးချက်များ",
      subtitle: "နေထိုင်သူအားလုံးအတွက် တရားဝင်အသိပေးချက်များကို ထုတ်ပြန်ခြင်းနှင့် စီမံခန့်ခွဲခြင်း။",
      back: "ဆက်သွယ်ရေးစာမျက်နှာသို့ ပြန်သွားရန်",
      comingSoon: "အသိပေးချက်စီမံခန့်ခွဲမှုစနစ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("notices");
  const mockData = crud.rows;

  const audiences = Array.from(new Set(mockData.map(e => e.audience)));

  const filteredData = mockData.filter(item => {
    if (!dateRange.matches(item.date)) return false;
    const matchesAudience = !audienceFilter || item.audience === audienceFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesSearch = !searchQuery || 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.code ?? "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchesAudience && matchesStatus && matchesSearch;
  });

  const sortedData = [...filteredData].sort((a, b) => {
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
          <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">
            Add New
          </Button>
        </Group>
      </Group>

      
      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", "title", "audience", "date", "status"] }}
        title={t.title} search={searchQuery} onSearchChange={(value) => { setSearchQuery(value); setPage(1); }}>
        <ListFilterPanel mb="xl"
          onReset={() => {
            dateRange.reset();
            setSearchQuery("");
            setAudienceFilter(null);
            setStatusFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>Search Notice</Text>}
              placeholder="Search by ID or Title"
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Target Audience</Text>}
              placeholder="Select Audience"
              data={audiences}
              value={audienceFilter}
              onChange={(value) => { setAudienceFilter(value); setPage(1); }}
              clearable
              searchable
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={['Active', 'Draft', 'Expired']}
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              clearable
              styles={{ input: { backgroundColor: 'white' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Notice ID</span>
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
                    <span>Title</span>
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
                <UnstyledButton onClick={() => handleSort('date')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Date</span>
                    <Center>
                      {sortConfig?.key === 'date' ? (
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
                  <Text size="sm" fw={700}>{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="blue" radius="md">
                      <IconFileText size={18} />
                    </ThemeIcon>
                    <Text size="sm" fw={500}>{item.title}</Text>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{item.audience}</Text>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm">{item.date}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge variant="light" color={item.status === 'Active' ? 'green' : item.status === 'Draft' ? 'gray' : 'red'} fw={700}>
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon variant="subtle" color="gray" onClick={() => crud.openView(item)} title="View"><IconEye size={16} /></ActionIcon>
                    <ActionIcon variant="subtle" color="blue" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {filteredData.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, filteredData.length)} of {filteredData.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(filteredData.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
