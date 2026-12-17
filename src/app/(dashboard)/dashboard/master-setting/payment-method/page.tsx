"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useState } from "react";
import { Title, Paper, Table, Group, Button, Stack, Text, ActionIcon, ThemeIcon, TextInput, Avatar, Pagination, Box, SimpleGrid, UnstyledButton, Badge } from "@mantine/core";
import { IconSearch, IconPlus, IconEye, IconEdit, IconTrash, IconWallet, IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Payment Methods",
    subtitle: "Manage specific payment accounts and methods for receiving payments.",
    addBtn: "Add Payment Method",
    searchPlaceholder: "Search payment methods...",
    thLogo: "Logo",
    thName: "Name",
    thType: "Type",
    thAccount: "Account Info",
    thStatus: "Status",
    thActions: "Actions",
    active: "Active",
    inactive: "Inactive",
    types: {
      "Bank Transfer": "Bank Transfer",
      "Mobile Wallet": "Mobile Wallet",
      "Cash": "Cash",
      "Card Payment": "Card Payment"
    }
  },
  mm: {
    title: "ငွေပေးချေမှုနည်းလမ်းများ",
    subtitle: "ငွေလက်ခံရန်အတွက် သီးခြားငွေပေးချေမှုအကောင့်များနှင့် နည်းလမ်းများကို စီမံခန့်ခွဲပါ။",
    addBtn: "ငွေပေးချေမှုနည်းလမ်းအသစ်ထည့်ရန်",
    searchPlaceholder: "ရှာဖွေရန်...",
    thLogo: "လိုဂို",
    thName: "အမည်",
    thType: "အမျိုးအစား",
    thAccount: "အကောင့်အချက်အလက်",
    thStatus: "အခြေအနေ",
    thActions: "လုပ်ဆောင်ချက်များ",
    active: "အသုံးပြုဆဲ",
    inactive: "ရပ်နားထား",
    types: {
      "Bank Transfer": "ဘဏ်မှတဆင့်ပေးချေမှု",
      "Mobile Wallet": "မိုဘိုင်းပိုက်ဆံအိတ်",
      "Cash": "ငွေသား",
      "Card Payment": "ကတ်ဖြင့်ပေးချေမှု"
    }
  }
};

export default function PaymentMethodPage() {
  const crud = useCrud("payment-methods");
  const paymentMethods = crud.rows;
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const itemsPerPage = 5;

  const { lang, mounted } = useTranslation();
  const t = translations[lang as keyof typeof translations] || translations.en;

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

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filteredData = paymentMethods.filter(item => dateRange.matches(item._raw?.createdAt) &&
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.account.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const rows = sortedData.map((method) => (
    <Table.Tr key={method.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(method.id)} /></Table.Td>
      <Table.Td>
        <Avatar src={method.logo} alt={method.name} radius="xl" size="sm" color="blue">{method.name?.trim().charAt(0).toUpperCase()}</Avatar>
      </Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="sm" variant="light" color="cyan">
            <IconWallet size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500}>{method.name}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{t.types[method.type as keyof typeof t.types] || method.type}</Table.Td>
      <Table.Td>{method.account}</Table.Td>
      <Table.Td>
        <Badge color={method.status === "Active" ? "green" : "gray"} variant="light">
          {method.status === "Active" ? t.active : t.inactive}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Group gap={8}>
          <ActionIcon variant="subtle" color="gray" title="View details" aria-label="View details" onClick={() => crud.openView(method)}><IconEye size={16} /></ActionIcon>
          <ActionIcon variant="light" color="orange" size="sm" onClick={() => crud.openEdit(method)}><IconEdit size={16} /></ActionIcon>
          <ActionIcon variant="light" color="red" size="sm" onClick={() => crud.confirmDelete(method)}><IconTrash size={16} /></ActionIcon>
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

      <ResourceListPanel exportSource={{ rows: sortedData, columns: [null, "name", "type", "account", "status"] }}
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
              <Table.Th c="white" style={{ padding: '8px' }}><Text fw={600} size="sm">{t.thLogo}</Text></Table.Th>
              <Th sorted={sortConfig?.key === 'name'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('name')}>{t.thName}</Th>
              <Th sorted={sortConfig?.key === 'type'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('type')}>{t.thType}</Th>
              <Th sorted={sortConfig?.key === 'account'} reversed={sortConfig?.direction === 'desc'} onSort={() => handleSort('account')}>{t.thAccount}</Th>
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
