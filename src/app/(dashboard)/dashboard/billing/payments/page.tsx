"use client";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel, matchesResourceSearch } from "@/components/crud/resource-list-panel";
import { useCrud } from "@/components/crud/use-crud";
import { useResourceMutations } from "@/lib/client/use-resource";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import {   Title, Text, Stack, Paper, Group, ThemeIcon, Button, Table, TextInput, ActionIcon, Badge , Pagination , UnstyledButton, Center, Tabs, Box, SimpleGrid, Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import {  IconHistory, IconEye, IconEdit, IconTrash, IconPlus , IconSelector, IconChevronUp, IconChevronDown, IconCalendar, IconCheck, IconX, IconReceipt, IconDeviceMobile } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";

export default function PaymentRecordsPage() {
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>("All");
  const [invoiceIdFilter, setInvoiceIdFilter] = useState<string | null>(null);
  const [residentFilter, setResidentFilter] = useState<string | null>(null);
  const [methodFilter, setMethodFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [activePage, setPage] = useState(1);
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

  const crud = useCrud("payments");
  const mockData = crud.rows;
  const { update } = useResourceMutations("payments");
  // Payments reported from the mobile app wait as Pending until the office checks the transfer
  const review = (id: string, status: "Completed" | "Failed") =>
    update.mutate(
      { id, values: { status } },
      {
        onSuccess: () => notifications.show({ color: status === "Completed" ? "green" : "orange", title: status === "Completed" ? "Payment confirmed" : "Payment rejected", message: "The resident will see this in the app." }),
        onError: (e) => notifications.show({ color: "red", title: "Error", message: (e as Error).message }),
      }
    );

  const invoiceIds = Array.from(new Set(mockData.map(e => e.invoiceId)));
  const residentNames = Array.from(new Set(mockData.map(e => e.resident)));
  const paymentMethods = Array.from(new Set(mockData.map(e => e.method)));

  const filteredData = mockData.filter(item => {
    const matchesTab = activeTab === "All" || item.status === activeTab;
    const matchesInvoice = !invoiceIdFilter || item.invoiceId === invoiceIdFilter;
    const matchesResident = !residentFilter || item.resident === residentFilter;
    const matchesMethod = !methodFilter || item.method === methodFilter;
    const matchesStatus = !statusFilter || item.status === statusFilter;
    return matchesTab && matchesInvoice && matchesResident && matchesMethod && matchesStatus && matchesResourceSearch(item, search, ["code","invoice","resident","method","status"]);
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
      title: "Payment Records",
      subtitle: "View and manage all resident payment history.",
      comingSoon: "Payment records management is coming soon.",
      status: {
        Completed: "Paid",
        Pending: "Pending review",
        Failed: "Failed"
      }
    },
    mm: {
      title: "ငွေပေးချေမှုမှတ်တမ်းများ",
      subtitle: "နေထိုင်သူများ၏ ငွေပေးချေမှုမှတ်တမ်းအားလုံးကို ကြည့်ရှုခြင်းနှင့် စီမံခန့်ခွဲခြင်း။",
      comingSoon: "ငွေပေးချေမှုမှတ်တမ်းစီမံခန့်ခွဲမှုအား မကြာမီ ရရှိနိုင်တော့မည်ဖြစ်သည်။",
      status: {
        Completed: "ပေးချေပြီး",
        Pending: "စစ်ဆေးရန်",
        Failed: "မအောင်မြင်ပါ"
      }
    },
  }[lang === "mm" ? "mm" : "en"];

  return (
    <Stack gap="xl" p="md">
      {crud.modal}
      <Group justify="space-between">
        <Stack gap={4}>
          <Title order={2} c="#b0163f">{t.title}</Title>
          <Text c="dimmed" size="sm">{t.subtitle}</Text>
        </Stack>
        <Button onClick={() => crud.openCreate()} leftSection={<IconPlus size={16} />} color="#b0163f" radius="md">
          Add New
        </Button>
      </Group>

      <ResourceListPanel title={t.title} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <Tabs value={activeTab} onChange={(val) => { setActiveTab(val); setPage(1); }} mb="xl" color="#b0163f">
          <Tabs.List>
            <Tabs.Tab value="All">
              <Group gap="xs">
                <span>All Payments</span>
                <Badge size="xs" variant="filled" color={activeTab === "All" ? "#b0163f" : "gray"}>{getCount("All")}</Badge>
              </Group>
            </Tabs.Tab>
            <Tabs.Tab value="Completed">
              <Group gap="xs">
                <span>{t.status.Completed}</span>
                <Badge size="xs" variant="filled" color={activeTab === "Completed" ? "#b0163f" : "gray"}>{getCount("Completed")}</Badge>
              </Group>
            </Tabs.Tab>
            <Tabs.Tab value="Pending">
              <Group gap="xs">
                <span>{t.status.Pending}</span>
                <Badge size="xs" variant="filled" color={getCount("Pending") > 0 ? "orange" : activeTab === "Pending" ? "#b0163f" : "gray"}>{getCount("Pending")}</Badge>
              </Group>
            </Tabs.Tab>
            <Tabs.Tab value="Failed">
              <Group gap="xs">
                <span>{t.status.Failed}</span>
                <Badge size="xs" variant="filled" color={activeTab === "Failed" ? "#b0163f" : "gray"}>{getCount("Failed")}</Badge>
              </Group>
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>

        <ListFilterPanel mb="xl" resetUncontrolled
          onReset={() => {
            setSearch("");
            setInvoiceIdFilter(null);
            setResidentFilter(null);
            setMethodFilter(null);
            setActiveTab("All");
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>Invoice ID</Text>}
              placeholder="Select Invoice"
              data={invoiceIds}
              size="sm"
              radius="md"
              clearable
              searchable
              value={invoiceIdFilter}
              onChange={(value) => { setInvoiceIdFilter(value); setPage(1); }}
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
              label={<Text fw={700} size="xs" mb={5}>Method</Text>}
              placeholder="Select Method"
              data={paymentMethods}
              size="sm"
              radius="md"
              clearable
              value={methodFilter}
              onChange={(value) => { setMethodFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <DatePickerInput
              label={<Text fw={700} size="xs" mb={5}>Date</Text>}
              placeholder="Filter by date"
              leftSection={<IconCalendar size={16} />}
              clearable
              size="sm"
              radius="md"
              styles={{ input: { backgroundColor: '#fff' } }}
            />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" highlightOnHover>
          <Table.Thead bg="#b0163f">
            <Table.Tr>
              <Table.Th fw={700} fz="sm" c="white">
                <UnstyledButton onClick={() => handleSort('code')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Payment ID</span>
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
                <UnstyledButton onClick={() => handleSort('invoiceId')} style={{ width: '100%', color: 'inherit' }}>
                  <Group justify="space-between" wrap="nowrap">
                    <span>Invoice & Resident</span>
                    <Center>
                      {sortConfig?.key === 'invoiceId' ? (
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
                    <span>Method / Date</span>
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
              <Table.Th fw={700} fz="sm" c="white">Transaction ID</Table.Th>
              <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sortedData.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700}>{item.code}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <ThemeIcon size="md" variant="light" color="green" radius="md">
                      <IconHistory size={18} />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Text size="sm" fw={500}>{item.invoiceId}</Text>
                      <Text size="xs" c="dimmed">{item.billType !== "-" ? `${item.billType} · ` : ""}{item.resident}{item.unit !== "-" ? ` (${item.unit})` : ""}</Text>
                      {item.fromApp && (
                        <Group gap={4}>
                          <IconDeviceMobile size={12} color="var(--mantine-color-blue-6)" />
                          <Text size="xs" c="blue.6">From mobile app{item.reference !== "-" ? ` · Ref ${item.reference}` : ""}</Text>
                        </Group>
                      )}
                    </Stack>
                  </Group>
                </Table.Td>
                <Table.Td style={{ whiteSpace: "nowrap" }}>
                  <Text size="sm" fw={700} c="green.7">{item.amount}</Text>
                </Table.Td>
                <Table.Td>
                  <Stack gap={0}>
                    <Text size="sm">{item.method}</Text>
                    <Text size="sm">{item.date}</Text>
                  </Stack>
                </Table.Td>
                <Table.Td>
                  <Badge variant="light" color={item.status === 'Completed' ? 'green' : item.status === 'Pending' ? 'orange' : 'red'} fw={700}>
                    {item.status === 'Completed' ? t.status.Completed : item.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="xs" ff="monospace" style={{ overflowWrap: 'anywhere', maxWidth: 220 }}>{item.reference}</Text>
                  {String(item.reference).startsWith('DEMO-') && <Badge size="xs" color="orange" variant="light">Demo · no money moved</Badge>}
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    {item.receiptUrl && (
                      <ActionIcon component="a" href={item.receiptUrl} target="_blank" variant="subtle" color="teal" title="View transfer screenshot"><IconReceipt size={16} /></ActionIcon>
                    )}
                    {item.status === "Pending" && (
                      <>
                        <Button size="compact-xs" color="green" leftSection={<IconCheck size={12} />} loading={update.isPending && update.variables?.id === item.id} onClick={() => review(item.id, "Completed")}>Confirm</Button>
                        <ActionIcon variant="subtle" color="orange" title="Reject" onClick={() => review(item.id, "Failed")}><IconX size={16} /></ActionIcon>
                      </>
                    )}
                    <ActionIcon component={Link} href={`/dashboard/billing/payments/${item.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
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
            Showing {((activePage - 1) * itemsPerPage) + 1} to {Math.min(activePage * itemsPerPage, filteredData.length)} of {filteredData.length} entries
          </Text>
          <Pagination total={Math.max(1, Math.ceil(filteredData.length / itemsPerPage))} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      
      </ResourceListPanel>
    </Stack>
  );
}
