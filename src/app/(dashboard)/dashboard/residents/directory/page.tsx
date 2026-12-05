"use client";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge, Pagination, UnstyledButton, Center, Tabs, Box, SimpleGrid, Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { IconAddressBook, IconChevronLeft, IconEye, IconEdit, IconTrash, IconPlus, IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import dayjs from "dayjs";

export default function ResidentDirectoryPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [residentNameFilter, setResidentNameFilter] = useState<string | null>(null);
  const [unitFilter, setUnitFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [phoneFilter, setPhoneFilter] = useState("");
  const [moveInDateFilter, setMoveInDateFilter] = useState<Date | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const [activePage, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<string | null>("All");
  const itemsPerPage = 5;

  const { lang } = useTranslation();

  const t = {
    en: {
      title: "Resident List",
      subtitle: "Comprehensive list of all owners and tenants across the property.",
      searchPlaceholder: "Search residents...",
      addNew: "Add New",
      columns: {
        id: "ID",
        name: "Name",
        residentType: "Resident Type",
        unit: "Unit",
        phone: "Phone",
        moveInDate: "Move In Date",
        status: "Status",
        actions: "Actions",
      }
    },
    mm: {
      title: "နေထိုင်သူများစာရင်း",
      subtitle: "အိမ်ခြံမြေတစ်ခုလုံးရှိ အိမ်ရှင်များနှင့် အိမ်ငှားများအားလုံး၏ ပြည့်စုံသောစာရင်း။",
      searchPlaceholder: "ရှာဖွေရန်...",
      addNew: "အသစ်ထည့်ရန်",
      columns: {
        id: "အမှတ်စဉ်",
        name: "အမည်",
        residentType: "နေထိုင်သူအမျိုးအစား",
        unit: "အခန်း",
        phone: "ဖုန်းနံပါတ်",
        moveInDate: "စတင်နေထိုင်သည့်နေ့",
        status: "အခြေအနေ",
        actions: "လုပ်ဆောင်ချက်များ",
      }
    },
  }[lang === "mm" ? "mm" : "en"];

  const crud = useCrud("residents");
  const mockData = crud.rows;

  const residentNames = Array.from(new Set(mockData.map(e => e.name)));
  const unitNumbers = Array.from(new Set(mockData.map(e => e.unit)));
  const residentTypes = ["All", ...Array.from(new Set(mockData.map(e => e.residentType)))];
  const phoneDigits = phoneFilter.replace(/\D/g, "");
  const moveInDate = moveInDateFilter ? dayjs(moveInDateFilter).format("YYYY-MM-DD") : null;

  const changeFilter = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setPage(1);
  };

  const filteredData = mockData.filter(item => {
    const matchesTab = activeTab === "All" || item.residentType === activeTab;
    const matchesName = !residentNameFilter || item.name === residentNameFilter;
    const matchesUnit = !unitFilter || item.unit === unitFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesPhone = !phoneDigits || String(item.phone ?? "").replace(/\D/g, "").includes(phoneDigits);
    const matchesMoveInDate = !moveInDate || item.moveInDate === moveInDate;
    return matchesTab && matchesName && matchesUnit && matchesStatus && matchesPhone && matchesMoveInDate;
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

  const Th = ({ children, reversed, sorted, onSort }: { children: React.ReactNode; reversed: boolean; sorted: boolean; onSort(): void }) => {
    const Icon = sorted ? (reversed ? IconChevronUp : IconChevronDown) : IconSelector;
    return (
      <Table.Th c="white" aria-sort={sorted ? (reversed ? "descending" : "ascending") : "none"}>
        <UnstyledButton onClick={onSort} style={{ display: 'flex', alignItems: 'center', gap: 'var(--mantine-spacing-xs)', width: '100%' }}>
          <Text fw={600} size="sm">{children}</Text>
          <Icon aria-hidden="true" />
        </UnstyledButton>
      </Table.Th>
    );
  };

  const getResidentTypeColor = (type: string) => {
    switch (type) {
      case 'Owner': return 'blue';
      case 'Tenant': return 'teal';
      default: return 'gray';
    }
  };

  return (
    <Stack gap="xl" p="md">
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#014F86">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#014F86" radius="md">
          {t.addNew}
        </Button>
      </Group>

      <Paper p="md" radius="md" withBorder shadow="sm">
        <Tabs value={activeTab} onChange={(value) => changeFilter(setActiveTab, value ?? "All")} mb="md" color="#014F86">
          <Tabs.List>
            {residentTypes.map(type => {
              const count = type === "All" ? mockData.length : mockData.filter(i => i.residentType === type).length;
              return (
                <Tabs.Tab key={type} value={type}>
                  <Group gap="xs">
                    <span>{type}</span>
                    <Badge size="xs" variant="filled" color={activeTab === type ? "#014F86" : "gray"}>{count}</Badge>
                  </Group>
                </Tabs.Tab>
              );
            })}
          </Tabs.List>
        </Tabs>

        <ListFilterPanel mb="md"
          onReset={() => {
            setResidentNameFilter(null);
            setUnitFilter(null);
            setStatusFilter(null);
            setActiveTab("All");
            setPhoneFilter("");
            setMoveInDateFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.columns.name}</Text>}
              placeholder="Select Resident"
              data={residentNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={residentNameFilter}
              onChange={(value) => changeFilter(setResidentNameFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.columns.unit}</Text>}
              placeholder="Select Unit"
              data={unitNumbers}
              size="sm"
              radius="md"
              clearable
              searchable
              value={unitFilter}
              onChange={(value) => changeFilter(setUnitFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.columns.status}</Text>}
              placeholder="Select Status"
              data={["Active", "Inactive"]}
              size="sm"
              radius="md"
              clearable
              value={statusFilter}
              onChange={(value) => changeFilter(setStatusFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={t.columns.residentType}
              data={residentTypes}
              size="sm"
              radius="md"
              value={activeTab}
              onChange={(value) => changeFilter(setActiveTab, value ?? "All")}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <TextInput
              label={t.columns.phone}
              type="tel"
              placeholder={t.columns.phone}
              size="sm"
              radius="md"
              value={phoneFilter}
              onChange={(event) => changeFilter(setPhoneFilter, event.currentTarget.value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <DatePickerInput
              label={t.columns.moveInDate}
              placeholder={t.columns.moveInDate}
              valueFormat="YYYY-MM-DD"
              size="sm"
              radius="md"
              clearable
              value={moveInDateFilter}
              onChange={(value) => changeFilter(setMoveInDateFilter, value)}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#014F86">
            <Table.Tr>
              <Th sorted={sortConfig?.key === 'code'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('code')}>{t.columns.id}</Th>
              <Th sorted={sortConfig?.key === 'name'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('name')}>{t.columns.name}</Th>
              <Th sorted={sortConfig?.key === 'residentType'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('residentType')}>{t.columns.residentType}</Th>
              <Th sorted={sortConfig?.key === 'unit'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('unit')}>{t.columns.unit}</Th>
              <Th sorted={sortConfig?.key === 'phone'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('phone')}>{t.columns.phone}</Th>
              <Th sorted={sortConfig?.key === 'moveInDate'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('moveInDate')}>{t.columns.moveInDate}</Th>
              <Th sorted={sortConfig?.key === 'status'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('status')}>{t.columns.status}</Th>
              <Table.Th data-actions-column c="white"><Text fw={600} size="sm">{t.columns.actions}</Text></Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td style={{ whiteSpace: "nowrap" }}><Text size="sm">{item.code}</Text></Table.Td>
                <Table.Td><Text size="sm">{item.name}</Text></Table.Td>
                <Table.Td>
                  <Badge color={getResidentTypeColor(item.residentType)} variant="light">
                    {item.residentType}
                  </Badge>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}><Text size="sm">{item.unit}</Text></Table.Td>
                <Table.Td>
                  <Text size="sm" style={{ whiteSpace: "nowrap" }}>{item.phone}</Text>
                  {item.appAccess === "Enabled" && (
                    <Badge variant="dot" color="blue" title={`Last app login: ${item.lastAppLogin}`}>Mobile app</Badge>
                  )}
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}><Text size="sm">{item.moveInDate}</Text></Table.Td>
                <Table.Td>
                  <Badge color={item.status === 'Active' ? 'green' : 'gray'} variant="light">
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={8}>
                    <ActionIcon component={Link} href={`/dashboard/residents/directory/${item.id}`} variant="light" color="blue" size="sm"><IconEye size={16} /></ActionIcon>
                    <ActionIcon variant="light" color="orange" size="sm" onClick={() => crud.openEdit(item)}><IconEdit size={16} /></ActionIcon>
                    <ActionIcon variant="light" color="red" size="sm" onClick={() => crud.confirmDelete(item)}><IconTrash size={16} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>

        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">Showing {Math.min((activePage - 1) * itemsPerPage + 1, sortedData.length)} to {Math.min(activePage * itemsPerPage, sortedData.length)} of {sortedData.length} entries</Text>
          <Pagination value={activePage} onChange={setPage} total={Math.ceil(sortedData.length / itemsPerPage)} color="#014F86" radius="md" />
        </Group>
      </Paper>
    </Stack>
  );
}
