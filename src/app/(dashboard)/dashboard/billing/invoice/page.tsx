"use client";

import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { PageHeading } from "@/components/admin-ui/page-heading";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useEffect, useState } from "react";
import { Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center, Box, SimpleGrid, Select } from "@mantine/core";
import {  IconFileInvoice, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function InvoiceGenerationPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>("All");
  const [unitFilter, setUnitFilter] = useState<string | null>(null);
  // "View Billing History" on a unit page links here with ?unit=<unit number>
  useEffect(() => {
    const unit = new URLSearchParams(window.location.search).get("unit");
    if (unit) setUnitFilter(unit);
  }, []);
  const [residentFilter, setResidentFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [search, setSearch] = useState("");
  const itemsPerPage = 5;

  const { lang } = useTranslation();

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const crud = useCrud("invoices");
  const mockData = crud.rows;

  const unitNumbers = Array.from(new Set(mockData.map(e => e.unit)));
  const residentNames = Array.from(new Set(mockData.map(e => e.resident)));

  const filteredData = mockData.filter(item => {
    if (!dateRange.matches(item.date)) return false;
    const matchesTab = activeTab === "All" || item.status === activeTab;
    const matchesUnit = !unitFilter || item.unit === unitFilter;
    const matchesResident = !residentFilter || item.resident === residentFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesTab && matchesUnit && matchesResident && matchesStatus &&
      matchesResourceSearch(item, search, ["code", "unit", "resident", "status"]);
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

  const getCount = (status: string) => {
    if (status === "All") return mockData.length;
    return mockData.filter(item => item.status === status).length;
  };

  const t = {
    en: {
      title: "Invoice Generation",
      subtitle: "Generate and manage monthly invoices for residents.",
      comingSoon: "Invoice generation system is coming soon.",
    },
    mm: {
      title: "ငွေတောင်းခံလွှာထုတ်ခြင်း",
      subtitle: "နေထိုင်သူများအတွက် လစဉ်ငွေတောင်းခံလွှာများကို ထုတ်ပေးခြင်းနှင့် စီမံခန့်ခွဲခြင်း။",
      comingSoon: "ငွေတောင်းခံလွှာထုတ်ခြင်းစနစ်အား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
    },
  }[lang === "mm" ? "mm" : "en"];

  const mm = lang === "mm";
  const unavailable = crud.isLoading || Boolean(crud.error);
  const invoiceTabs = [
    { value: "All", label: mm ? "အားလုံး" : "All Invoices", count: getCount("All"), tone: "neutral" },
    { value: "Paid", label: mm ? "ပေးချေပြီး" : "Paid", count: getCount("Paid"), tone: "success" },
    { value: "Unpaid", label: mm ? "မပေးချေရသေး" : "Unpaid", count: getCount("Unpaid"), tone: "warning" },
    { value: "Overdue", label: mm ? "ရက်ကျော်" : "Overdue", count: getCount("Overdue"), tone: "error" },
  ];
  const total = mockData.length;

  return (
    <Stack gap={24} maw={1440} w="100%" mx="auto">
      {crud.modal}
      <Stack gap={16}>
        <PageHeading
          title={t.title}
          subtitle={t.subtitle}
          breadcrumb={<VisitorBreadcrumb items={[
            { label: mm ? "ငွေတောင်းခံခြင်းနှင့် ဘဏ္ဍာရေး" : "Billing & Finance", href: "/dashboard/overview/billing" },
            { label: t.title },
          ]} />}
          action={
            <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} radius="md"
              variant="gradient" gradient={{ from: "#ce214b", to: "#b0163f", deg: 90 }}>
              {mm ? "အသစ်ဖန်တီးရန်" : "Create New"}
            </Button>
          }
        />
        <StatisticCards cards={invoiceTabs.map(({ value, label, count, tone }) => ({
          label: value === "All" ? (mm ? "စုစုပေါင်း" : "Total Invoices") : label,
          value: unavailable ? "—" : count,
          tone,
          note: unavailable ? undefined : value === "All"
            ? `${total} ${mm ? "စောင်" : total === 1 ? "invoice" : "invoices"}`
            : `${total ? Math.round(count / total * 100) : 0}%`,
        }))} />
      </Stack>

      <ResourceListPanel exportSource={{ rows: sortedData, columns: ["code", ["unit", "resident"], "amount", ["date", "dueDate"], "status"] }}
        title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}
        filterTabs={{
          value: activeTab,
          onChange: value => { setActiveTab(value); setPage(1); },
          items: invoiceTabs,
        }}
      >

        <ListFilterPanel mb="md"
          onReset={() => {
            dateRange.reset();
            setUnitFilter(null);
            setResidentFilter(null);
            setStatusFilter(null);
            setSearch("");
            setActiveTab("All");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>Unit</Text>}
              placeholder="Select Unit"
              data={unitNumbers}
              size="sm"
              radius="md"
              clearable
              searchable
              value={unitFilter}
              onChange={(value) => { setUnitFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Resident</Text>}
              placeholder="Select Resident"
              data={residentNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={residentFilter}
              onChange={(value) => { setResidentFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>Status</Text>}
              placeholder="Select Status"
              data={["Paid", "Unpaid", "Overdue"]}
              size="sm"
              radius="md"
              clearable
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Invoice ID</span>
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
                <UnstyledButton onClick={() => handleSort('unit')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Unit & Resident</span>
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
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('resident')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Amount</span>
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
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('amount')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Date / Due Date</span>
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
                      <IconFileInvoice size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={500}>{item.unit}</Text>
                      <Text size="xs" c="dimmed">{item.resident}</Text>
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700} c="blue.7">{item.amount}</Text>
                </Table.Td>
                <Table.Td>
                  <Stack gap={0}>
                    <Text size="sm">{item.date}</Text>
                    <Text size="xs" c="dimmed">Due: {item.dueDate}</Text>
                  </Stack>
                </Table.Td>
                <Table.Td>
                  <Badge variant="light" color={item.status === 'Paid' ? 'green' : item.status === 'Overdue' ? 'red' : 'orange'} fw={700}>
                    {item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon component={Link} href={`/dashboard/billing/invoice/${item.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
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
