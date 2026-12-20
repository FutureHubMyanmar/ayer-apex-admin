"use client";
import { RecordViewLink } from "@/components/dashboard/record-view-link";

import panelStyles from "@/components/dashboard/dashboard-panel.module.css";


import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListPanel } from "@/components/crud/resource-list-panel";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { useState } from "react";
import {
  Paper,
  Title,
  Text,
  Group,
  Badge,
  Stack,
  ThemeIcon,
  Table,
  Button,
  Box,
  SimpleGrid,
  TextInput,
  Select,
  Pagination,
  UnstyledButton,
  Center,
  Alert,
} from "@mantine/core";
import {
  IconSelector,
  IconChevronUp,
  IconChevronDown,
  IconUser,
  IconShieldCheck,
  IconUserPlus,
  IconRotate,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { DashboardCharts } from "./DashboardCharts";
import { Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { DashboardChartContainer } from "@/components/dashboard/dashboard-chart-container";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";

type DashboardData = {
  generatedAt?: string;
  visitorActivity: {
    totalVisits: number;
    activeCount: number;
    activeVisitors: { id: string; passNo: string; name: string; phone: string; host: string; date: string; type: string; href: string }[];
  };
  queues?: { visitorApprovalsPending: number };
  today?: { visitorApprovalsRequested: number; visitorsCheckedIn: number };
  stats: Record<string, { value: string; diff: number; description: string }>;
  billingData: Record<string, string | number>[];
  financeData: Record<string, string | number>[];
  expenseData: Record<string, string | number>[];
  invoiceStatus: { name: string; value: number }[];
  unitStatus: Record<string, number>;
};

const translations = {
  en: {
    pageTitle: "Dashboard Overview",
    pageSubtitle: "Monitor your property performance and recent activities at a glance.",
    lastUpdate: "Last updated",
    registerVisitor: "Register Visitor",
    reviewPending: "Review pending",
    queueUnavailable: "Counts unavailable",
    retry: "Retry",
    stats: {
      occupancy_rate: "Occupancy Rate",
      active_residents: "Active Residents",
      maintenance_tickets: "Maintenance Tickets",
      pending_payments: "Pending Payments",
      desc_occupancy: "Up from 80% last month",
      desc_residents: "2 new move-ins this week",
      desc_maintenance: "2 emergency, 6 normal",
      desc_payments: "3 overdue by 7+ days",
    },
    visitors: {
      title: "Recent Visitors",
      searchPlaceholder: "Search visitors...",
      filterType: "All Types",
      thName: "Visitor Name",
      thHost: "Host Unit",
      thTime: "Entry Time",
      thType: "Type",
      thStatus: "Status",
      thContact: "Contact Info",
      thActions: "Actions",
    },
    activities: {
      title: "Recent Activities",
      subtitle: "Latest events across all departments",
      viewAll: "View Detail",
      thUser: "User / Resident",
      thType: "Activity Type",
      thStatus: "Current Status",
      thTime: "Time Elapsed",
      types: {
        Maintenance: "Maintenance",
        Payment: "Payment",
        Registration: "Registration",
        Visitor: "Visitor",
      },
      status: {
        "In Progress": "In Progress",
        "Completed": "Completed",
        "New": "New",
        "Checked Out": "Checked Out",
      },
      times: {
        "2 hours ago": "2 hours ago",
        "5 hours ago": "5 hours ago",
        "1 day ago": "1 day ago",
        "2 days ago": "2 days ago",
      }
    },
    occupancy: {
      title: "Occupancy Rate",
      subtitle: "Property unit status overview",
      occupied: "Occupied",
      available: "Available Units",
      maintenance: "Under Maintenance",
      reserved: "Reserved",
      noUnits: "No units yet",
      viewDetail: "View Detail",
    },
    revenue: {
      title: "Revenue Target",
      progress: "Progress to Goal",
      remaining: "$12,500 remaining to reach April goal",
    },
    expenses: {
      title: "Expense Overview",
      subtitle: "Departmental spending breakdown",
      viewReport: "View Detail",
      categories: {
        maintenance: "Maintenance",
        utilities: "Utilities",
        salary: "Salary",
        marketing: "Marketing",
        other: "Other",
      }
    }
  },
  mm: {
    pageTitle: "ဒက်ရှ်ဘုတ်အကျဉ်းချုပ်",
    pageSubtitle: "သင်၏အိမ်ခြံမြေလုပ်ဆောင်ချက်များနှင့် လတ်တလောလှုပ်ရှားမှုများကို တစ်နေရာတည်းတွင် ကြည့်ရှုပါ။",
    lastUpdate: "နောက်ဆုံးရရှိချိန်",
    registerVisitor: "ဧည့်သည်မှတ်ပုံတင်ရန်",
    reviewPending: "စောင့်ဆိုင်းနေသူများကို ကြည့်ရန်",
    queueUnavailable: "အရေအတွက်ကို မရနိုင်ပါ",
    retry: "ထပ်မံကြိုးစားရန်",
    stats: {
      occupancy_rate: "နေထိုင်မှုနှုန်း",
      active_residents: "နေထိုင်သူဦးရေ",
      maintenance_tickets: "ပြုပြင်ထိန်းသိမ်းမှုလက်မှတ်များ",
      pending_payments: "ပေးဆောင်ရန်ကျန်ငွေများ",
      desc_occupancy: "ပြီးခဲ့သည့်လက ၈၀% မှ မြင့်တက်လာသည်",
      desc_residents: "ယခုအပတ်တွင် အသစ် ၂ ဦး ပြောင်းရွှေ့လာသည်",
      desc_maintenance: "အရေးပေါ် ၂ ခု၊ ပုံမှန် ၆ ခု",
      desc_payments: "၇ ရက်ကျော် နောက်ကျနေသော ၃ ခု",
    },
    visitors: {
      title: "လတ်တလောဧည့်သည်များ",
      searchPlaceholder: "ဧည့်သည်များကို ရှာဖွေရန်...",
      filterType: "အမျိုးအစားအားလုံး",
      thName: "ဧည့်သည်အမည်",
      thHost: "နေထိုင်သူယူနစ်",
      thTime: "ဝင်ရောက်ချိန်",
      thType: "အမျိုးအစား",
      thStatus: "အခြေအနေ",
      thContact: "ဆက်သွယ်ရန်",
      thActions: "လုပ်ဆောင်ချက်များ",
    },
    activities: {
      title: "လတ်တလောလှုပ်ရှားမှုများ",
      subtitle: "ဌာနအားလုံးမှ နောက်ဆုံးဖြစ်ရပ်များ",
      viewAll: "လှုပ်ရှားမှုအားလုံးကြည့်ရန်",
      thUser: "အသုံးပြုသူ / နေထိုင်သူ",
      thType: "လှုပ်ရှားမှုအမျိုးအစား",
      thStatus: "လက်ရှိအခြေအနေ",
      thTime: "ကြာမြင့်ချိန်",
      types: {
        Maintenance: "ပြုပြင်ထိန်းသိမ်းမှု",
        Payment: "ငွေပေးချေမှု",
        Registration: "မှတ်ပုံတင်ခြင်း",
        Visitor: "ဧည့်သည်",
      },
      status: {
        "In Progress": "လုပ်ဆောင်ဆဲ",
        "Completed": "ပြီးစီး",
        "New": "အသစ်",
        "Checked Out": "ထွက်ခွာပြီး",
      },
      times: {
        "2 hours ago": "၂ နာရီအလို",
        "5 hours ago": "၅ နာရီအလို",
        "1 day ago": "၁ ရက်အလို",
        "2 days ago": "၂ ရက်အလို",
      }
    },
    occupancy: {
      title: "နေထိုင်မှုနှုန်း",
      subtitle: "ယူနစ်များ၏ လက်ရှိအခြေအနေ",
      occupied: "နေထိုင်သူရှိသည်",
      available: "အားလပ်သောယူနစ်များ",
      maintenance: "ပြုပြင်နေဆဲ",
      reserved: "ကြိုတင်မှာထား",
      noUnits: "အခန်း မရှိသေးပါ",
      viewDetail: "အသေးစိတ်",
    },
      revenue: {
      title: "ဝင်ငွေရည်မှန်းချက်",
      progress: "ရည်မှန်းချက်သို့ရောက်ရှိမှု",
      remaining: "ဧပြီလရည်မှန်းချက်ပြည့်မီရန် $12,500 လိုအပ်သည်",
    },
    expenses: {
      title: "အသုံးစရိတ် အကျဉ်းချုပ်",
      subtitle: "ဌာနအလိုက် အသုံးစရိတ် ခွဲဝေမှု",
      viewReport: "အစီရင်ခံစာ ကြည့်ရန်",
      categories: {
        maintenance: "ပြုပြင်ထိန်းသိမ်းမှု",
        utilities: "အသုံးအဆောင်",
        salary: "လစာ",
        marketing: "စျေးကွက်ရှာဖွေရေး",
        other: "အခြား",
      }
    }
  }
};

export default function DashboardDetails() {
  const [expanded, setExpanded] = useState(false);
  const { lang } = useTranslation();
  const t = translations[lang];

  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activePage, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const itemsPerPage = 5;
  const [visitorSearch, setVisitorSearch] = useState("");
  const [visitorNameFilter, setVisitorNameFilter] = useState<string | null>(null);
  const [hostUnitFilter, setHostUnitFilter] = useState<string | null>(null);
  const [contactInfoFilter, setContactInfoFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const { data: dash, isError: dashError, refetch: refetchDash } = useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardData>("/api/dashboard"), refetchInterval: 60000 });
  const monthlyExpenseData = dash?.expenseData ?? [];
  const activeVisitors = dash?.visitorActivity?.activeVisitors ?? [];
  
  const visitorNames = Array.from(new Set(activeVisitors.map(v => v.name)));
  const hostUnits = Array.from(new Set(activeVisitors.map(v => v.host)));

  const query = visitorSearch.trim().toLowerCase();
  const filteredVisitors = activeVisitors.filter(v => {
    if (query && ![v.name, v.passNo, v.host, v.phone, v.type].some(value => String(value ?? "").toLowerCase().includes(query))) return false;
    if (!dateRange.matches(v.date)) return false;
    const matchesName = !visitorNameFilter || v.name === visitorNameFilter;
    const matchesHost = !hostUnitFilter || v.host === hostUnitFilter;
    const matchesContact = !contactInfoFilter || v.phone.toLowerCase().includes(contactInfoFilter.toLowerCase());
    const matchesType = !typeFilter || v.type === typeFilter;
    return matchesName && matchesHost && matchesContact && matchesType;
  });

  const sortedVisitors = [...filteredVisitors].sort((a, b) => {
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
      <Table.Th>
        <UnstyledButton onClick={onSort} style={{ width: '100%', color: 'inherit' }}>
          <Group justify="space-between" wrap="nowrap">
            <Text fw={700} fz="sm">{children}</Text>
            <Center>
              <Icon size={14} color={sorted ? "#b0163f" : "currentColor"} />
            </Center>
          </Group>
        </UnstyledButton>
      </Table.Th>
    );
  };
  return (
    <Stack gap="md">
      <Group justify="flex-end">
            <Button component={Link} href="/dashboard/visitors/registration" leftSection={<IconUserPlus size={16} />} color="#b0163f" radius="md">
              {t.registerVisitor}
            </Button>
          {(dash?.queues?.visitorApprovalsPending ?? 0) > 0 && (
            <Button component={Link} href="/dashboard/visitors/approval?status=Pending" variant="light" color="orange" radius="md"
              leftSection={<IconShieldCheck size={18} />} rightSection={<Badge color="orange">{dash?.queues?.visitorApprovalsPending}</Badge>}>
              {t.reviewPending}
            </Button>
          )}
          {dashError && (
            <Alert color="red" title={t.queueUnavailable}>
              <Button size="xs" variant="light" color="red" leftSection={<IconRotate size={14} />} onClick={() => refetchDash()}>{t.retry}</Button>
            </Alert>
          )}
      </Group>
      {/* Active Visitors - Full Width */}
      <ResourceListPanel
        title="Active Visitors"
        subtitle="Valid visitor passes and open VIP visits"
        exportSource={{ rows: sortedVisitors, columns: [["passNo", "name"], "host", "phone", "type"] }}
        search={visitorSearch}
        onSearchChange={value => { setVisitorSearch(value); setPage(1); }}
        filtersActive={Boolean(visitorNameFilter || hostUnitFilter || contactInfoFilter || typeFilter || dateRange.active)}
      >
        <ListFilterPanel
          onReset={() => {
            dateRange.reset();
            setVisitorNameFilter(null);
            setHostUnitFilter(null);
            setContactInfoFilter("");
            setTypeFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid data-list-fields="4" cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.visitors.thName}</Text>}
              placeholder="Select Visitor"
              data={visitorNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={visitorNameFilter}
              onChange={value => { setVisitorNameFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.visitors.thHost}</Text>}
              placeholder="Select Unit"
              data={hostUnits}
              size="sm"
              radius="md"
              clearable
              searchable
              value={hostUnitFilter}
              onChange={value => { setHostUnitFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>{t.visitors.thContact}</Text>}
              placeholder="Enter contact info"
              size="sm"
              radius="md"
              value={contactInfoFilter}
              onChange={(e) => { setContactInfoFilter(e.currentTarget.value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.visitors.thType}</Text>}
              placeholder={t.visitors.filterType}
              data={Array.from(new Set(activeVisitors.map(visitor => visitor.type)))}
              size="sm"
              radius="md"
              clearable
              value={typeFilter}
              onChange={value => { setTypeFilter(value); setPage(1); }}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>

        <Table.ScrollContainer minWidth={760}>
          <Table verticalSpacing="md" horizontalSpacing="md" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th data-export-select w={44}><ExportSelectAll ids={sortedVisitors.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map(record => String(record.id))} /></Table.Th>
                <Th 
                  sorted={sortConfig?.key === 'name'} 
                  reversed={sortConfig?.direction === 'desc'} 
                  onSort={() => handleSort('name')}
                >
                  {t.visitors.thName}
                </Th>
                <Th 
                  sorted={sortConfig?.key === 'host'} 
                  reversed={sortConfig?.direction === 'desc'} 
                  onSort={() => handleSort('host')}
                >
                  {t.visitors.thHost}
                </Th>
                <Th 
                  sorted={sortConfig?.key === 'phone'} 
                  reversed={sortConfig?.direction === 'desc'} 
                  onSort={() => handleSort('phone')}
                >
                  {t.visitors.thContact}
                </Th>
                <Th 
                  sorted={sortConfig?.key === 'type'} 
                  reversed={sortConfig?.direction === 'desc'} 
                  onSort={() => handleSort('type')}
                >
                  {t.visitors.thType}
                </Th>
                <Table.Th data-actions-column fw={700} fz="sm" ta="right">{t.visitors.thActions}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {sortedVisitors.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map((visitor) => (
                <Table.Tr key={visitor.id}>
                  <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(visitor.id)} /></Table.Td>
                  <Table.Td>
                    <Group gap="sm">
                      <ThemeIcon size="md" variant="light" radius="md">
                        <IconUser size={18} />
                      </ThemeIcon>
                      <Stack gap={0}>
                        <Text size="sm" fw={700}>{visitor.name}</Text>
                        <Text size="xs" c="dimmed">{visitor.passNo}</Text>
                      </Stack>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" fw={500}>{visitor.host}</Text>
                  </Table.Td>
                  <Table.Td style={{ whiteSpace: "nowrap" }}>
                    <Text size="sm" fw={500}>{visitor.phone}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Badge 
                      variant="light" 
                      color={visitor.type === 'Guest' ? 'blue' : visitor.type === 'Delivery' ? 'orange' : visitor.type === 'Service' ? 'grape' : 'violet'} 
                      fw={700}
                      tt="uppercase"
                    >
                      {visitor.type}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end">
                      <RecordViewLink href={visitor.href} record={visitor.name} />
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
              {sortedVisitors.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={6} ta="center" py="xl">
                    <Text c="dimmed" size="sm">No active visitors found</Text>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            Showing {sortedVisitors.length === 0 ? 0 : (activePage - 1) * itemsPerPage + 1} to {Math.min(activePage * itemsPerPage, sortedVisitors.length)} of {sortedVisitors.length} entries
          </Text>
          <Pagination total={Math.ceil(sortedVisitors.length / itemsPerPage)} value={activePage} onChange={setPage} color="#b0163f" />
        </Group>
      </ResourceListPanel>
      <details onToggle={event => setExpanded(event.currentTarget.open)}>
        <summary style={{cursor:"pointer",fontWeight:600}}>{lang === "mm" ? "နောက်ထပ် အစီရင်ခံစာများ" : "Additional reports"}</summary>
        {expanded && <Stack gap="md" mt="md">
      <DashboardCharts billingData={dash?.billingData} financeData={dash?.financeData} bookingData={dash?.invoiceStatus} />
          <Stack gap="md">
            {/* Expense Overview */}
            <Paper radius="md" withBorder className={panelStyles.panel} style={{ overflow: "hidden", height: '470px' }}>
               <Box p="lg">
                <Group justify="space-between">
                  <Stack gap={0}>
                    <Title order={3} className="dashboard-heading">{t.expenses.title}</Title>
                    <Text size="xs" c="dimmed" fw={500}>{t.expenses.subtitle}</Text>
                  </Stack>
                  <Button component={Link} href="/dashboard/billing/expenses" variant="light" size="xs" radius="md">{t.expenses.viewReport}</Button>
                </Group>
              </Box>
              <Box p="md" style={{ height: 'calc(22.75rem * var(--mantine-scale))' }}>
                <DashboardChartContainer>
                  <BarChart data={monthlyExpenseData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9ecef" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      cursor={false}
                      formatter={(value: any, name: any) => [`$${value}`, t.expenses.categories[name as keyof typeof t.expenses.categories] || name]}
                    />
                    <Legend iconType="square" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Bar dataKey="maintenance" name={t.expenses.categories.maintenance} stackId="1" fill="#b0163f" maxBarSize={40} />
                    <Bar dataKey="utilities" name={t.expenses.categories.utilities} stackId="1" fill="#FF6B6B" maxBarSize={40} />
                    <Bar dataKey="salary" name={t.expenses.categories.salary} stackId="1" fill="#607697" maxBarSize={40} />
                    <Bar dataKey="marketing" name={t.expenses.categories.marketing} stackId="1" fill="#FFA94D" maxBarSize={40} />
                    <Bar dataKey="other" name={t.expenses.categories.other} stackId="1" fill="#7048E8" maxBarSize={40} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </DashboardChartContainer>
              </Box>
            </Paper>
          </Stack>
        </Stack>}
      </details>
    </Stack>
  );
}
