"use client";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, TextInput, Stack, Text, ThemeIcon, ActionIcon, Badge , Pagination , UnstyledButton, Center, Collapse, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconEdit, IconTrash, IconBuildingCommunity , IconSelector, IconChevronUp, IconChevronDown, IconFilter } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Facilities / Common Areas",
    subtitle: "Manage and monitor all shared facilities and common areas.",
    addBtn: "Add Facility",
    searchPlaceholder: "Search facilities...",
    thFacility: "Facility Name",
    thLocation: "Location",
    thOpeningTime: "Opening Time",
    thCloseTime: "Close Time",
    thCapacity: "Capacity",
    thRemark: "Remark",
    thStatus: "Status",
    thActions: "Actions",
    status: {
      "Open": "Open",
      "Cleaning": "Cleaning",
      "Maintenance": "Maintenance"
    }
  },
  mm: {
    title: "အသုံးအဆောင်များ / ဘုံနေရာများ",
    subtitle: "ဘုံအသုံးပြုသည့် အသုံးအဆောင်များနှင့် နေရာအားလုံးကို စီမံခန့်ခွဲပြီး စောင့်ကြည့်ပါ။",
    addBtn: "အသုံးအဆောင်သစ်ထည့်ရန်",
    searchPlaceholder: "အသုံးအဆောင်များ ရှာဖွေရန်...",
    thFacility: "အသုံးအဆောင်အမည်",
    thLocation: "တည်နေရာ",
    thOpeningTime: "ဖွင့်ချိန်",
    thCloseTime: "ပိတ်ချိန်",
    thCapacity: "လူဦးရေ",
    thRemark: "မှတ်ချက်",
    thStatus: "အခြေအနေ",
    thActions: "လုပ်ဆောင်ချက်များ",
    status: {
      "Open": "ဖွင့်ထားသည်",
      "Cleaning": "သန့်ရှင်းရေးလုပ်ဆဲ",
      "Maintenance": "ပြုပြင်ထိန်းသိမ်းဆဲ"
    }
  }
};

export default function FacilitiesPage() {
  const crud = useCrud("facilities");
  const elements = crud.rows;
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [facilityNameFilter, setFacilityNameFilter] = useState<string | null>(null);
  const [locationFilter, setLocationFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const facilityNames = Array.from(new Set(elements.map(e => e.name)));
  const locations = Array.from(new Set(elements.map(e => e.location)));

  const filteredData = elements.filter(item => {
    const matchesName = !facilityNameFilter || item.name === facilityNameFilter;
    const matchesLocation = !locationFilter || item.location === locationFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesName && matchesLocation && matchesStatus;
  });

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    const aValue = a[key as keyof typeof a];
    const bValue = b[key as keyof typeof b];
    if (aValue < bValue) return direction === 'asc' ? -1 : 1;
    if (aValue > bValue) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const [activePage, setPage] = useState(1);
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();
  const t = translations[lang as keyof typeof translations] || translations.en;

  

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="md" variant="light" color={element.color} radius="md">
            <IconBuildingCommunity size={18} />
          </ThemeIcon>
          <Stack gap={0}>
            <Text size="sm" fw={700}>{element.name}</Text>
            <Text size="xs" c="dimmed">{element.code}</Text>
          </Stack>
        </Group>
      </Table.Td>
      <Table.Td>
        <Text size="sm" fw={500}>{element.location}</Text>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{element.openingTime}</Text>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{element.closeTime}</Text>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{element.capacity}</Text>
      </Table.Td>
      <Table.Td>
        <Text size="sm" c="dimmed" style={{ maxWidth: 150 }} truncate>{element.remark}</Text>
      </Table.Td>
      <Table.Td>
        <Badge 
          variant="dot" 
          color={element.status === "Open" ? "green" : "orange"}
          fw={700}
        >
          {t.status[element.status as keyof typeof t.status] || element.status}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/facilities/${element.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
          <ActionIcon variant="subtle" color="blue" onClick={() => crud.openEdit(element)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon variant="subtle" color="red" onClick={() => crud.confirmDelete(element)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl" p="md">
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#014F86">{t.title}</Title>
          <Text c="dimmed" size="sm" fw={500}>{t.subtitle}</Text>
        </Stack>
        <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#014F86" radius="md">{t.addBtn}</Button>
      </Group>

      <Paper p="md" radius="md" withBorder shadow="sm">
        <ListFilterPanel mb="xl"
          onReset={() => {
            setFacilityNameFilter(null);
            setLocationFilter(null);
            setStatusFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thFacility}</Text>}
              placeholder="Select Facility"
              data={facilityNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={facilityNameFilter}
              onChange={setFacilityNameFilter}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thLocation}</Text>}
              placeholder="Select Location"
              data={locations}
              size="sm"
              radius="md"
              clearable
              searchable
              value={locationFilter}
              onChange={setLocationFilter}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.thStatus}</Text>}
              placeholder="Select Status"
              data={["Open", "Cleaning", "Maintenance"]}
              size="sm"
              radius="md"
              clearable
              value={statusFilter}
              onChange={setStatusFilter}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760} mt="sm">
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#014F86">
            <Table.Tr>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.thFacility}</span>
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
                <UnstyledButton onClick={() => handleSort('location')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.thLocation}</span>
                    <Center>
                      {sortConfig?.key === 'location' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th fw={700} fz="sm" c="white">{t.thOpeningTime}</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">{t.thCloseTime}</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">{t.thCapacity}</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">{t.thRemark}</Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('status')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.thStatus}</span>
                    <Center>
                      {sortConfig?.key === 'status' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">{t.thActions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.ceil(rows.length / itemsPerPage)} value={activePage} onChange={setPage} color="#014F86" />
        </Group>
      
      </Paper>
    </Stack>
  );
}
