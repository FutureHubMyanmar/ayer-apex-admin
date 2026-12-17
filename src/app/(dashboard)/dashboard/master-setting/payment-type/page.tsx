"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Paper, Table, Group, Button, Stack, Text, ActionIcon, ThemeIcon, TextInput, Pagination, Box, SimpleGrid, Badge, UnstyledButton } from "@mantine/core";
import { IconSearch, IconPlus, IconEye, IconEdit, IconTrash, IconCreditCard, IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Payment Types",
    subtitle: "Manage different categories of payment accepted by the system.",
    addBtn: "Add Payment Type",
    searchPlaceholder: "Search payment types...",
    thName: "Name",
    thDescription: "Description",
    thStatus: "Status",
    thActions: "Actions",
    active: "Active",
    inactive: "Inactive",
    types: {
      "Cash": "Cash",
      "Bank Transfer": "Bank Transfer",
      "Credit Card": "Credit Card",
      "Mobile Wallet": "Mobile Wallet",
      "Cheque": "Cheque",
      "Direct cash payments": "Direct cash payments",
      "Direct bank deposits": "Direct bank deposits",
      "Online credit card payments": "Online credit card payments",
      "AYAPay, WavePay, etc.": "AYAPay, WavePay, etc.",
      "Company or personal cheques": "Company or personal cheques"
    }
  },
  mm: {
    title: "ငွေပေးချေမှုအမျိုးအစားများ",
    subtitle: "စနစ်မှ လက်ခံသော ငွေပေးချေမှု အမျိုးအစားများကို စီမံခန့်ခွဲပါ။",
    addBtn: "ငွေပေးချေမှုအမျိုးအစားအသစ်ထည့်ရန်",
    searchPlaceholder: "ရှာဖွေရန်...",
    thName: "အမည်",
    thDescription: "ဖော်ပြချက်",
    thStatus: "အခြေအနေ",
    thActions: "လုပ်ဆောင်ချက်များ",
    active: "အသုံးပြုဆဲ",
    inactive: "ရပ်နားထား",
    types: {
      "Cash": "လက်ငင်းငွေ",
      "Bank Transfer": "ဘဏ်မှတဆင့်ပေးချေမှု",
      "Credit Card": "ခရက်ဒစ်ကတ်",
      "Mobile Wallet": "မိုဘိုင်းပိုက်ဆံအိတ်",
      "Cheque": "ချက်လက်မှတ်",
      "Direct cash payments": "လက်ငင်းငွေဖြင့် တိုက်ရိုက်ပေးချေမှုများ",
      "Direct bank deposits": "ဘဏ်မှတဆင့် တိုက်ရိုက်ငွေသွင်းမှုများ",
      "Online credit card payments": "အွန်လိုင်းခရက်ဒစ်ကတ်ဖြင့် ပေးချေမှုများ",
      "AYAPay, WavePay, etc.": "AYAPay, WavePay, စသည်တို့",
      "Company or personal cheques": "ကုမ္ပဏီ သို့မဟုတ် ကိုယ်ပိုင် ချက်လက်မှတ်များ"
    }
  }
};

export default function PaymentTypePage() {
  const crud = useCrud("payment-types");
  const paymentTypes = crud.rows;
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [searchQuery, setSearchQuery] = useState("");
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();
  const t = translations[lang as keyof typeof translations] || translations.en;

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const Th = ({ children, reversed, sorted, onSort }: { children: React.ReactNode; reversed: boolean; sorted: boolean; onSort(): void }) => {
    const Icon = sorted ? (reversed ? IconChevronUp : IconChevronDown) : IconSelector;
    return (
      <Table.Th c="white">
        <UnstyledButton onClick={onSort} style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '8px' }}>
          <Text fw={600} size="sm">{children}</Text>
          <Icon size={14} stroke={1.5} style={{ color: sorted ? '#b0163f' : 'gray' }} />
        </UnstyledButton>
      </Table.Th>
    );
  };

  const filteredData = paymentTypes.filter(item => dateRange.matches(item._raw?.createdAt) &&
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const rows = sortedData.map((type) => (
    <Table.Tr key={type.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(type.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="sm" variant="light" color="blue">
            <IconCreditCard size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500}>{t.types[type.name as keyof typeof t.types] || type.name}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{t.types[type.description as keyof typeof t.types] || type.description}</Table.Td>
      <Table.Td>
        <Badge color={type.status === "Active" ? "green" : "gray"} variant="light">
          {type.status === "Active" ? t.active : t.inactive}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={8}>
          <ActionIcon variant="subtle" color="gray" title="View details" aria-label="View details" onClick={() => crud.openView(type)}><IconEye size={16} /></ActionIcon>
          <ActionIcon variant="light" color="orange" size="sm" onClick={() => crud.openEdit(type)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon variant="light" color="red" size="sm" onClick={() => crud.confirmDelete(type)}><IconTrash size={16} /></ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl" p="md">
      <VisitorBreadcrumb />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} fz={28} fw={700} c="#b0163f">{t.title}</Title>
          <Text c="dimmed" size="sm" fw={500}>{t.subtitle}</Text>
        </Stack>
        <Button onClick={() => crud.openCreate()} color="#b0163f" leftSection={<IconPlus size={18} />} radius="md">{t.addBtn}</Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["name", "description", "status"] }}
        title={t.title} search={searchQuery} onSearchChange={(value) => { setSearchQuery(value); setPage(1); }}>
        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setSearchQuery("");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label="Search"
              placeholder={t.searchPlaceholder}
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.currentTarget.value); setPage(1); }}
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
              <Th sorted={sortConfig?.key === 'name'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('name')}>{t.thName}</Th>
              <Th sorted={sortConfig?.key === 'description'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('description')}>{t.thDescription}</Th>
              <Th sorted={sortConfig?.key === 'status'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('status')}>{t.thStatus}</Th>
              <Table.Th data-actions-column c="white" style={{ padding: '8px' }}><Text fw={600} size="sm">{t.thActions}</Text></Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {filteredData.length > 0 ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, filteredData.length)} of {filteredData.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(filteredData.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      </ResourceListPanel>
    </Stack>
  );
}
