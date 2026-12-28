"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useCanCreateInvoice } from "@/components/dashboard/invoice-creation-access";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { useListFilters } from "@/components/crud/use-list-filters";

import { cancelButtonProps } from "@/components/crud/form-action-props";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { ElectricityGauges } from "@/components/dashboard/electricity-gauges";
import { useQueryClient } from "@tanstack/react-query";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { appDayjs as dayjs } from "@/lib/date-time";
import { api } from "@/lib/client/api";
import Link from "next/link";
import { useState } from "react";
import {   Title, Paper, Table, Group, Button, Stack, Text, ActionIcon, ThemeIcon, TextInput , Pagination , UnstyledButton, Center } from "@mantine/core";
import {  IconFileInvoice, IconSearch, IconEye , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";


const translations = {
  en: {
    title: "Billing & Invoices",
    subtitle: "Manage property fees, utilities, and resident invoicing.",
    generateBtn: "Generate Invoices",
    searchPlaceholder: "Search invoices by ID, unit or type...",
    thInvoiceId: "Invoice ID",
    thUnit: "Unit",
    thType: "Type",
    thAmount: "Amount",
    thDueDate: "Due Date",
    thStatus: "Status",
    thActions: "Actions",
    unit: "Unit",
    status: {
      Paid: "Paid",
      Pending: "Pending",
      Overdue: "Overdue"
    },
    types: {
      "Monthly Fee": "Monthly Fee",
      "Utility": "Utility"
    }
  },
  mm: {
    title: "ငွေတောင်းခံလွှာများနှင့် အင်ဗွိုင်းများ",
    subtitle: "အိမ်ခြံမြေခငွေများ၊ အသုံးအဆောင်စရိတ်များနှင့် နေထိုင်သူများ၏ ငွေတောင်းခံလွှာများကို စီမံခန့်ခွဲပါ။",
    generateBtn: "အင်ဗွိုင်းများထုတ်ရန်",
    searchPlaceholder: "ID၊ ယူနစ် သို့မဟုတ် အမျိုးအစားဖြင့် ရှာဖွေရန်...",
    thInvoiceId: "အင်ဗွိုင်းနံပါတ်",
    thUnit: "ယူနစ်",
    thType: "အမျိုးအစား",
    thAmount: "ပမာဏ",
    thDueDate: "ပေးချေရမည့်ရက်",
    thStatus: "အခြေအနေ",
    thActions: "လုပ်ဆောင်ချက်များ",
    unit: "ယူနစ်",
    status: {
      Paid: "ပေးချေပြီး",
      Pending: "စောင့်ဆိုင်းဆဲ",
      Overdue: "ရက်လွန်"
    },
    types: {
      "Monthly Fee": "လစဉ်ကြေး",
      "Utility": "အသုံးအဆောင်စရိတ်"
    }
  }
};

export default function BillingPage() {
  const canCreate = useCanCreateInvoice();
  const crud = useCrud("invoices");
  const elements = crud.rows;
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const generateInvoices = () =>
    modals.openConfirmModal({
      cancelProps: cancelButtonProps,
      title: "Generate monthly invoices",
      centered: true,
      children: (
        <Text size="sm">
          Create the {dayjs().format("MMMM YYYY")} maintenance-fee invoice for every occupied unit (amount = the unit&apos;s monthly fee, due on the 15th)?
          Units that already have this month&apos;s invoice are skipped.
        </Text>
      ),
      labels: { confirm: "Generate", cancel: "Cancel" },
      onConfirm: async () => {
        setGenerating(true);
        try {
          const res = await api<{ month: string; created: number; skipped: number }>("/api/billing/generate-invoices", { method: "POST", json: {} });
          await qc.invalidateQueries();
          notifications.show({
            color: res.created ? "green" : "blue",
            title: res.created ? `${res.created} invoices created` : "Nothing to create",
            message: `${res.month}: ${res.skipped} unit(s) already had an invoice or no monthly fee.`,
          });
        } catch (e) {
          notifications.show({ color: "red", title: "Error", message: (e as Error).message });
        } finally {
          setGenerating(false);
        }
      },
    });
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filters = useListFilters(elements, {"type": "Type", "unit": "Unit", "status": "Status"}, () => setPage(1), () => setSearch(""));
  const sortedData = elements.filter((row) => filters.matches(row) && matchesResourceSearch(row, search, ["code","type","unit","status","date"])).sort((a, b) => {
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
          <ThemeIcon size="sm" variant="light">
            <IconFileInvoice size={16} />
          </ThemeIcon>
          <Text size="sm" fw={500}>{element.code}</Text>
        </Group>
      </Table.Td>
      <Table.Td>{t.unit} {element.unit}</Table.Td>
      <Table.Td>{t.types[element.type as keyof typeof t.types] || element.type}</Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text fw={700} size="sm">{element.amount}</Text>
      </Table.Td>
      <Table.Td style={{ whiteSpace: "nowrap" }}>
        <Text size="sm">{element.date}</Text>
      </Table.Td>
      <Table.Td>
        <ListStatusBadge status={element.status}>{t.status[element.status as keyof typeof t.status] || element.status}</ListStatusBadge>
      </Table.Td>
      <Table.Td>
        <Group gap={4} justify="flex-end">
          <ActionIcon component={Link} href={`/dashboard/billing/invoice/${element.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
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
        {canCreate && <Button data-page-action="create" data-action-resource="invoices" color="apex" loading={generating} onClick={generateInvoices}>{t.generateBtn}</Button>}
      </Group>

      <ElectricityGauges language={lang} linkToRecords liveMeter dense />

      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", "unit", "type", "amount", "date", "status"] }}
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
                    <span>{t.thInvoiceId}</span>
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
                <UnstyledButton onClick={() => handleSort('unit')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.thUnit}</span>
                    <Center>
                      {sortConfig?.key === 'unit' ? (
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
                    <span>{t.thType}</span>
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
                <UnstyledButton onClick={() => handleSort('type')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>{t.thAmount}</span>
                    <Center>
                      {sortConfig?.key === 'type' ? (
                        sortConfig.direction === 'asc' ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                      ) : (
                        <IconSelector size={14} color="gray" />
                      )}
                    </Center>
                  </Group>
                </UnstyledButton>
              </Table.Th>
              <Table.Th c="white">{t.thDueDate}</Table.Th>
              <Table.Th c="white">{t.thStatus}</Table.Th>
              <Table.Th data-actions-column c="white" ta="right">{t.thActions}</Table.Th>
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
