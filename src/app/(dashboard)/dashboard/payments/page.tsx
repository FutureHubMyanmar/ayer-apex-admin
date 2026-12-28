"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { useListFilters } from "@/components/crud/use-list-filters";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import Link from "next/link";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, TextInput, Stack, ActionIcon, Text, ThemeIcon , Pagination , UnstyledButton, Center } from "@mantine/core";
import {  IconPlus, IconSearch, IconEye, IconReceipt, IconCreditCard, IconBuildingBank, IconCash , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Payment Transactions",
    subtitle: "View and track all incoming payments and transaction history.",
    addBtn: "Record Payment",
    searchPlaceholder: "Search payments by ID, resident or method...",
    table: {
      paymentId: "Payment ID",
      resident: "Resident",
      amount: "Amount",
      method: "Method",
      date: "Date",
      status: "Status",
      actions: "Actions",
    },
    methods: {
      "Credit Card": "Credit Card",
      "Bank Transfer": "Bank Transfer",
      Cash: "Cash",
    },
    statuses: {
      Completed: "Completed",
      Pending: "Pending",
    },
  },
  mm: {
    title: "ငွေပေးချေမှုမှတ်တမ်းများ",
    subtitle: "ဝင်လာသော ငွေပေးချေမှုအားလုံးနှင့် မှတ်တမ်းရာဇဝင်ကို ကြည့်ရှုခြေရာခံပါ။",
    addBtn: "ငွေပေးချေမှုမှတ်တမ်းတင်ရန်",
    searchPlaceholder: "နံပါတ်၊ နေထိုင်သူ သို့မဟုတ် နည်းလမ်းဖြင့် ရှာဖွေရန်...",
    table: {
      paymentId: "ငွေပေးချေမှုနံပါတ်",
      resident: "နေထိုင်သူ",
      amount: "ပမာဏ",
      method: "နည်းလမ်း",
      date: "ရက်စွဲ",
      status: "အခြေအနေ",
      actions: "လုပ်ဆောင်ချက်များ",
    },
    methods: {
      "Credit Card": "ကတ်ဖြင့်ပေးချေမှု",
      "Bank Transfer": "ဘဏ်မှတစ်ဆင့်လွှဲပြောင်းမှု",
      Cash: "လက်ငင်းငွေသား",
    },
    statuses: {
      Completed: "ပြီးစီး",
      Pending: "စောင့်ဆိုင်းဆဲ",
    },
  },
};

const getMethodIcon = (method: string) => {
  switch (method) {
    case "Credit Card": return <IconCreditCard size={14} />;
    case "Bank Transfer": return <IconBuildingBank size={14} />;
    case "Cash": return <IconCash size={14} />;
    default: return <IconReceipt size={14} />;
  }
};

export default function PaymentsPage() {
  const crud = useCrud("payments");
  const elements = crud.rows;
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filters = useListFilters(elements, {"method": "Payment method", "status": "Status"}, () => setPage(1), () => setSearch(""));
  const sortedData = elements.filter((row) => filters.matches(row) && matchesResourceSearch(row, search, ["code","resident","method","status","date"])).sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key as keyof typeof a] < b[key as keyof typeof b]) return direction === 'asc' ? -1 : 1;
    if (a[key as keyof typeof a] > b[key as keyof typeof b]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const [activePage, setPage] = useState(1);
  const itemsPerPage = DEFAULT_PAGE_SIZE;

  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  

  const rows = sortedData.map((element) => (
    <Table.Tr key={element.id}>
      <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(element.id)} /></Table.Td>
      <Table.Td>
        <Group gap="sm">
          <ThemeIcon size="sm" variant="light" color="green">
            <IconReceipt size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500}>{element.code}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{element.resident}</Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text fw={700} size="sm" color="green.7">{element.amount}</Text>
      </Table.Td>
      <Table.Td>
        <Group gap={4}>
          {getMethodIcon(element.method)}
          <Text size="sm">{t.methods[element.method as keyof typeof t.methods] || element.method}</Text>
        </Group>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm" c="dimmed">{element.date}</Text>
      </Table.Td>
      <Table.Td>
        <ListStatusBadge status={element.status}>{t.statuses[element.status as keyof typeof t.statuses] || element.status}</ListStatusBadge>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/billing/payments/${element.id}`} variant="subtle" color="gray">
            <IconEye size={16} />
          </ActionIcon>
          <ActionIcon data-page-action="edit" data-action-resource="payments" variant="subtle" color="blue" onClick={() => crud.openEdit(element)}>
            <IconReceipt size={16} />
          </ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb title={t.title} />
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2} c="apex">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button data-page-action="create" data-action-resource="payments" onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="apex">{t.addBtn}</Button>
      </Group>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", "resident", "amount", "method", "date", "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        {filters.panel}
        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead bg="apex">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.paymentId}</span>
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
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('resident')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.resident}</span>
                    <Center>
                      {sortConfig?.key === 'resident' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('amount')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.amount}</span>
                    <Center>
                      {sortConfig?.key === 'amount' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">
                <UnstyledButton onClick={() => handleSort('method')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.table.method}</span>
                    <Center>
                      {sortConfig?.key === 'method' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">{t.table.date}</Table.Th>
              <Table.Th c="white">{t.table.status}</Table.Th>
              <Table.Th data-actions-column c="white" ta="right">{t.table.actions}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{rows.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage)}</Table.Tbody>
        </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {rows.length ? ((activePage - 1) * itemsPerPage) + 1 : 0} to {Math.min(activePage * itemsPerPage, rows.length)} of {rows.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(rows.length / itemsPerPage))} value={activePage} onChange={setPage} color="apex" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
