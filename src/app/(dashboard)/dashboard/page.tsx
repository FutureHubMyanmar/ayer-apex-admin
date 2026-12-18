"use client";

import panelStyles from "@/components/dashboard/dashboard-panel.module.css";
import { RecordViewLink } from "@/components/dashboard/record-view-link";

import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ResourceListPanel } from "@/components/crud/resource-list-panel";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { OverviewCards } from "@/components/dashboard/overview-cards";
import activity from "@/components/dashboard/visitor-activity.module.css";
import { useState } from "react";
import {
  Grid,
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
  Progress,
  SimpleGrid,
  ActionIcon,
  TextInput,
  Select,
  Pagination,
  UnstyledButton,
  Center,
  Alert,
  Skeleton,
} from "@mantine/core";
import {
  IconUsers,
  IconMapPin,
  IconLogin,
  IconClipboardList,
  IconBuilding,
  IconTools,
  IconReceipt,
  IconArrowUpRight,
  IconArrowDownRight,
  IconClock,
  IconEdit,
  IconTrash,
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
import { Building3DCard } from "@/components/three/building-3d-card";
import { useStatusColors } from "@/components/three/status-colors";
import { PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { DashboardChartContainer } from "@/components/dashboard/dashboard-chart-container";
import { ElectricityGauges } from "@/components/dashboard/electricity-gauges";
import Link from "next/link";
import { appDayjs as dayjs } from "@/lib/date-time";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { useCrud } from "@/components/crud/use-crud";

type DashboardData = {
  generatedAt?: string;
  visitorActivity: { totalVisits: number; visitorsOnSite: number };
  queues?: { visitorApprovalsPending: number };
  today?: { visitorApprovalsRequested: number; visitorsCheckedIn: number };
  stats: Record<string, { value: string; diff: number; description: string }>;
  billingData: Record<string, string | number>[];
  financeData: Record<string, string | number>[];
  expenseData: Record<string, string | number>[];
  invoiceStatus: { name: string; value: number }[];
  unitStatus: Record<string, number>;
};

const stats = [
  { id: "occupancy_rate", icon: IconBuilding, href: "/dashboard/units", description: "desc_occupancy" },
  { id: "pending_payments", icon: IconReceipt, href: "/dashboard/billing/invoice", description: "desc_payments" },
  { id: "maintenance_tickets", icon: IconTools, href: "/dashboard/maintenance", description: "desc_maintenance" },
  { id: "active_residents", icon: IconUsers, href: "/dashboard/residents/directory", description: "desc_residents" },
] as const;

const translations = {
  en: {
    pageTitle: "Dashboard Overview",
    pageSubtitle: "Monitor your property performance and recent activities at a glance.",
    lastUpdate: "Last updated",
    registerVisitor: "Register Visitor",
    visitorActivity: "Visitor activity",
    onSite: "On site now",
    reviewPending: "Review pending",
    todayHint: "Myanmar time (Asia/Yangon)",
    pendingRequestedToday: "Requests today",
    visitorsCheckedInToday: "Check-ins today",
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
    visitorActivity: "ဧည့်သည်စာရင်း",
    onSite: "လက်ရှိရှိနေသူ",
    reviewPending: "စောင့်ဆိုင်းနေသူများကို ကြည့်ရန်",
    todayHint: "မြန်မာစံတော်ချိန် (Asia/Yangon)",
    pendingRequestedToday: "ယနေ့ တောင်းဆိုချက်များ",
    visitorsCheckedInToday: "ယနေ့ဝင်ရောက်သူ",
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

export default function DashboardPage() {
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

  const { data: dash, isLoading: dashLoading, isError: dashError, refetch: refetchDash } = useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardData>("/api/dashboard"), refetchInterval: 60000 });
  const visitorCrud = useCrud("visitors");
  const recentVisitors = visitorCrud.rows.map((v) => ({
    row: v,
    id: v.id,
    passNo: v.passNo,
    name: v.name,
    phone: v.phone,
    host: v.host,
    time: v.time,
    expectedOut: v.expectedOut,
    type: v.type,
    purpose: v.purpose,
    status: v.inOut,
  }));
  const monthlyExpenseData = dash?.expenseData ?? [];

  // Unit status breakdown for the occupancy card (live counts, colours from Settings)
  const { colors: statusColors } = useStatusColors();
  const unitStatus = dash?.unitStatus ?? {};
  const totalUnits = Object.values(unitStatus).reduce((a, b) => a + b, 0);
  const occupancyRows = [
    { key: "Occupied", name: t.occupancy.occupied },
    { key: "Available", name: t.occupancy.available },
    { key: "Maintenance", name: t.occupancy.maintenance },
    { key: "Reserved", name: t.occupancy.reserved },
    ...Object.keys(unitStatus).filter((k) => !["Occupied", "Available", "Maintenance", "Reserved"].includes(k)).map((k) => ({ key: k, name: k })),
  ].map((r) => ({ ...r, value: unitStatus[r.key] ?? 0, color: statusColors[r.key] ?? "#adb5bd" }));
  const occupancyPct = totalUnits ? Math.round(((unitStatus.Occupied ?? 0) / totalUnits) * 100) : 0;

  const activeVisitors = recentVisitors.filter(v => v.status === "In");
  
  const visitorNames = Array.from(new Set(activeVisitors.map(v => v.name)));
  const hostUnits = Array.from(new Set(activeVisitors.map(v => v.host)));

  const query = visitorSearch.trim().toLowerCase();
  const filteredVisitors = activeVisitors.filter(v => {
    if (query && ![v.name, v.passNo, v.host, v.phone, v.type].some(value => String(value ?? "").toLowerCase().includes(query))) return false;
    if (!dateRange.matches(v.row.date)) return false;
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

  const cards = stats.map((base) => {
    const live = dash?.stats?.[base.id];
    const diff = live?.diff ?? 0;
    const DiffIcon = diff > 0 ? IconArrowUpRight : IconArrowDownRight;
    return {
      id: base.id,
      icon: base.icon,
      href: base.href,
      label: t.stats[base.id],
      value: live?.value ?? "?",
      description: live?.description ?? t.stats[base.description],
      note: <><DiffIcon size={12} />{Math.abs(diff)}%</>,
      active: false,
    };
  });

  return (
    <Stack data-dashboard-overview gap="xl" pt={0} pb="md" px={0}>
      <Stack gap={16}>
        {visitorCrud.modal}
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
          <Stack gap={4}>
            <Title order={1} className="dashboard-heading" fz={{ base: 26, sm: 30 }}>{t.pageTitle}</Title>
            <Text className="dashboard-overview-subtitle" c="dimmed" size="sm" fw={500}>{t.pageSubtitle}</Text>
          </Stack>
          <Group gap="xs" wrap="wrap">
            <Paper withBorder px="md" py="xs" radius="md">
              <Group gap="xs">
                <IconClock size={16} aria-hidden="true" />
                <Text size="xs" fw={500}>
                  {t.lastUpdate}:{" "}
                  {dash?.generatedAt
                    ? dayjs(dash.generatedAt).format("MMMM D, YYYY · hh:mm A")
                    : dashError
                      ? "—"
                      : dayjs().format("MMMM D, YYYY")}
                </Text>
              </Group>
            </Paper>
            <Button component={Link} href="/dashboard/visitors/registration" leftSection={<IconUserPlus size={16} />} color="#b0163f" radius="md">
              {t.registerVisitor}
            </Button>
          </Group>
        </Group>
      </Stack>

      <OverviewCards cards={cards} view={t.occupancy.viewDetail} />

      <Paper withBorder radius="md" p="md" aria-busy={dashLoading}>
        <Group gap="md" justify="space-between">
          <Group gap="sm" wrap="nowrap">
            <span className={activity.icon}><IconUsers size={22} stroke={1.8} aria-hidden /></span>
            <Stack gap={2}>
              <h3 className={activity.title}>{t.visitorActivity}</h3>
              <Text size="xs" c="dimmed">{t.todayHint}</Text>
            </Stack>
          </Group>
          {dashLoading ? (
            <div className={activity.metrics}>
              {[0, 1, 2, 3].map(index => (
                <Skeleton key={index} height={40} width="85%" radius="md" />
              ))}
            </div>
          ) : dashError || !dash?.queues || !dash.today || !dash.visitorActivity ? (
            <Alert color="red" title={t.queueUnavailable}>
              <Button size="xs" variant="light" color="red" leftSection={<IconRotate size={14} />} onClick={() => refetchDash()}>{t.retry}</Button>
            </Alert>
          ) : (
            <>
              <div className={activity.metrics}>
                {[
                  { label: lang === "mm" ? "ဝင်ရောက်မှုစုစုပေါင်း" : "Total visits", value: dash.visitorActivity.totalVisits, icon: IconUsers },
                  { label: t.onSite, value: dash.visitorActivity.visitorsOnSite, icon: IconMapPin },
                  { label: t.visitorsCheckedInToday, value: dash.today.visitorsCheckedIn, icon: IconLogin },
                  { label: t.pendingRequestedToday, value: dash.today.visitorApprovalsRequested, icon: IconClipboardList },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className={activity.metric}>
                    <span className={activity.icon}><Icon size={18} stroke={1.8} aria-hidden /></span>
                    <Text className="dashboard-chart-value">{value}</Text>
                    <Text size="xs" c="dimmed" className={activity.label}>{label}</Text>
                  </div>
                ))}
              </div>
              {dash.queues.visitorApprovalsPending > 0 && (
                <Button component={Link} href="/dashboard/visitors/approval?status=Pending" variant="light" color="orange" radius="md"
                  leftSection={<IconShieldCheck size={18} />} rightSection={<Badge color="orange">{dash.queues.visitorApprovalsPending}</Badge>}>
                  {t.reviewPending}
                </Button>
              )}
            </>
          )}
        </Group>
      </Paper>

      <ElectricityGauges language={lang} linkToRecords />

      <DashboardCharts billingData={dash?.billingData} financeData={dash?.financeData} bookingData={dash?.invoiceStatus} />

      <Building3DCard />

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, lg: 8 }}>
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
                    <Bar dataKey="salary" name={t.expenses.categories.salary} stackId="1" fill="#00AC79" maxBarSize={40} />
                    <Bar dataKey="marketing" name={t.expenses.categories.marketing} stackId="1" fill="#FFA94D" maxBarSize={40} />
                    <Bar dataKey="other" name={t.expenses.categories.other} stackId="1" fill="#7048E8" maxBarSize={40} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </DashboardChartContainer>
              </Box>
            </Paper>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="md">
            {/* Occupancy Rate */}
            <Paper radius="md" withBorder className={panelStyles.panel} style={{ overflow: "hidden", minHeight: '470px' }}>
               <Box p="lg">
                <Group justify="space-between">
                  <Stack gap={0}>
                    <Title order={3} className="dashboard-heading">{t.occupancy.title}</Title>
                    <Text size="xs" c="dimmed" fw={500}>{t.occupancy.subtitle}</Text>
                  </Stack>
                  <Button component={Link} href="/dashboard/reports/occupancy" variant="light" size="xs" radius="md">{t.occupancy.viewDetail}</Button>
                </Group>
              </Box>
              <Box p="xl">
                <Box style={{ position: 'relative', height: 'calc(14.5rem * var(--mantine-scale))' }}>
                  {totalUnits === 0 ? (
                    <Center h="100%"><Text size="sm" c="dimmed">{dash ? t.occupancy.noUnits : "…"}</Text></Center>
                  ) : (
                    <>
                      <DashboardChartContainer>
                        <PieChart>
                          <Pie data={occupancyRows.filter((r) => r.value > 0)} cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none">
                            {occupancyRows.filter((r) => r.value > 0).map((entry) => (
                              <Cell key={entry.key} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            itemStyle={{ fontWeight: 600, color: '#495057' }}
                          />
                        </PieChart>
                      </DashboardChartContainer>
                      <Stack gap={0} align="center" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}>
                        <Text ta="center" className="dashboard-chart-value">{occupancyPct}%</Text>
                        <Text ta="center" size="xs" c="dimmed" fw={700} tt="uppercase" lts={1}>{t.occupancy.occupied}</Text>
                      </Stack>
                    </>
                  )}
                </Box>
                <Stack gap="sm">
                  {occupancyRows.filter((r) => r.value > 0 || ["Occupied", "Available", "Maintenance"].includes(r.key)).map((r) => (
                    <Group key={r.key} justify="space-between" mb={-5}>
                      <Group gap="xs">
                        <Box w={10} h={10} style={{ borderRadius: '50%', backgroundColor: r.color }} />
                        <Text size="xs" fw={600}>{r.name}</Text>
                      </Group>
                      <Text size="xs" fw={800}>{r.value}</Text>
                    </Group>
                  ))}
                  <Progress.Root size="md" radius="xl" mt="xs">
                    {occupancyRows.filter((r) => r.value > 0).map((r) => (
                      <Progress.Section key={r.key} value={(r.value / totalUnits) * 100} color={r.color} />
                    ))}
                  </Progress.Root>
                </Stack>
              </Box>
            </Paper>
          </Stack>
        </Grid.Col>
      </Grid>

      {/* Active Visitors - Full Width */}
      <ResourceListPanel
        title="Active Visitors"
        subtitle="Currently on premises"
        toolbarAction={<Button component={Link} href="/dashboard/visitors" variant="light" size="xs" color="blue" radius="md" mr={4}>Expense Overview</Button>}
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
              data={["Guest", "Delivery", "Service", "Contractor"]}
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
                      color={visitor.type === 'Guest' ? 'blue' : visitor.type === 'Delivery' ? 'orange' : visitor.type === 'Service' ? 'teal' : 'violet'} 
                      fw={700}
                      tt="uppercase"
                    >
                      {visitor.type}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end">
                      <RecordViewLink href={`/dashboard/visitors/history/${visitor.id}`} record={visitor.name} />
                      <ActionIcon variant="subtle" onClick={() => visitorCrud.openEdit(visitor.row)}><IconEdit size={16} /></ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => visitorCrud.confirmDelete(visitor.row)}><IconTrash size={16} /></ActionIcon>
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
    </Stack>
  );
}
