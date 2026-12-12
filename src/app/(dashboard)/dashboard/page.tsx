"use client";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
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
  ScrollArea,
  TextInput,
  Select,
  Pagination,
  UnstyledButton,
  Center,
  Collapse,
  Skeleton,
  Alert,
} from "@mantine/core";
import {
  IconUsers,
  IconBuilding,
  IconTools,
  IconReceipt,
  IconArrowUpRight,
  IconArrowDownRight,
  IconClock,
  IconSearch,
  IconEye,
  IconEdit,
  IconTrash,
  IconSelector,
  IconChevronUp,
  IconChevronDown,
  IconUser,
  IconFilter,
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
  {
    id: "occupancy_rate",
    title: "Occupancy Rate",
    value: "85%",
    diff: 5,
    icon: IconBuilding,
    color: "#014F86",
    description: "Up from 80% last month",
  },
  {
    id: "pending_payments",
    title: "Pending Payments",
    value: "12",
    diff: -8,
    icon: IconReceipt,
    color: "#FF6B6B",
    description: "3 overdue by 7+ days",
  },
  {
    id: "maintenance_tickets",
    title: "Open Maintenance",
    value: "8",
    diff: -15,
    icon: IconTools,
    color: "#FFA94D",
    description: "2 emergency, 6 normal",
  },
  {
    id: "active_residents",
    title: "Active Residents",
    value: "245",
    diff: 2,
    icon: IconUsers,
    color: "#00AC79",
    description: "2 new move-ins this week",
  },
];

const translations = {
  en: {
    pageTitle: "Dashboard Overview",
    pageSubtitle: "Monitor your property performance and recent activities at a glance.",
    lastUpdate: "Last updated",
    registerVisitor: "Register Visitor",
    needsAttention: "Needs attention",
    needsAttentionHint: "Queues waiting for action",
    visitorApprovals: "Visitor approvals",
    reviewPending: "Review pending",
    today: "Today",
    todayHint: "Myanmar time (Asia/Yangon)",
    pendingRequestedToday: "Visitor requests today",
    visitorsCheckedInToday: "Visitors checked in today",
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
    needsAttention: "ချက်ချင်းဆောင်ရွက်ရန်",
    needsAttentionHint: "စောင့်ဆိုင်းနေသော လုပ်ငန်းစာရင်းများ",
    visitorApprovals: "ဧည့်သည်အတည်ပြုချက်များ",
    reviewPending: "စောင့်ဆိုင်းနေသူများကို ကြည့်ရန်",
    today: "ယနေ့",
    todayHint: "မြန်မာစံတော်ချိန် (Asia/Yangon)",
    pendingRequestedToday: "ယနေ့ တောင်းဆိုချက်များ",
    visitorsCheckedInToday: "ယနေ့ ဝင်ရောက်လာသော ဧည့်သည်များ",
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
  const { lang, mounted } = useTranslation();
  const t = translations[lang];

  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [activePage, setPage] = useState(1);
  const itemsPerPage = 5;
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

  const { data: dash, isLoading: dashLoading, isError: dashError, refetch: refetchDash } = useQuery({ queryKey: ["dashboard"], queryFn: () => api<DashboardData>("/api/dashboard") });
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

  const filteredVisitors = activeVisitors.filter(v => {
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
      <Table.Th c="white">
        <UnstyledButton onClick={onSort} style={{ width: '100%', color: 'inherit' }}>
          <Group justify="space-between" wrap="nowrap">
            <Text fw={700} fz="sm" c="white">{children}</Text>
            <Center>
              <Icon size={14} color={sorted ? "white" : "rgba(255,255,255,0.5)"} />
            </Center>
          </Group>
        </UnstyledButton>
      </Table.Th>
    );
  };

  const cards = stats.map((base) => {
    const live = dash?.stats?.[base.id];
    const stat = { ...base, value: live?.value ?? "…", diff: live?.diff ?? 0, description: live?.description };
    const Icon = stat.icon;
    const DiffIcon = stat.diff > 0 ? IconArrowUpRight : IconArrowDownRight;
    
    // Map descriptions to translation keys
    const descKey = stat.id === "occupancy_rate" ? "desc_occupancy" :
                    stat.id === "active_residents" ? "desc_residents" :
                    stat.id === "maintenance_tickets" ? "desc_maintenance" : "desc_payments";

    return (
      <Paper 
        p="xl" 
        radius="md" 
        key={stat.id} 
        style={{ 
          border: '1px solid rgba(255,255,255,0.2)',
          backgroundColor: stat.color,
          color: 'white',
          boxShadow: 'none',
          transition: 'transform 0.2s ease',
          cursor: 'pointer',
          position: 'relative',
          overflow: 'hidden'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-4px)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'translateY(0)';
        }}
      >
        <Group justify="space-between" align="center" mb="lg" wrap="nowrap">
          <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
            <Text size="sm" c="rgba(255,255,255,0.9)" fw={600} tt="uppercase" lts={1} truncate>
              {t.stats[stat.id as keyof typeof t.stats] || stat.id}
            </Text>
            <Title order={2} c="white" style={{ fontSize: 'calc(1.5rem + 0.5vw)' }}>
              {stat.value}
            </Title>
          </Stack>
          <ThemeIcon
            size="xl"
            radius="md"
            variant="transparent"
            style={{ flexShrink: 0 }}
          >
            <Icon size={36} color="rgba(255,255,255,0.8)" stroke={1.5} />
          </ThemeIcon>
        </Group>

        <Group justify="space-between" align="center" wrap="nowrap">
          <Text c="rgba(255,255,255,0.8)" size="xs" fw={500} truncate style={{ flex: 1, minWidth: 0 }}>
            {stat.description ?? t.stats[descKey as keyof typeof t.stats]}
          </Text>
          <Badge
            variant="transparent"
            size="sm"
            leftSection={<DiffIcon size={12} />}
            style={{ fontWeight: 700, color: 'white', backgroundColor: 'rgba(255,255,255,0.2)', flexShrink: 0 }}
          >
            {Math.abs(stat.diff)}%
          </Badge>
        </Group>
      </Paper>
    );
  });

  return (
    <Stack gap="xl" p="md">
      {visitorCrud.modal}
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
        <Stack gap={4}>
          <Title order={1} c="#014F86" fz={{ base: 26, sm: 30 }}>{t.pageTitle}</Title>
          <Text c="dimmed" size="sm" fw={500}>{t.pageSubtitle}</Text>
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
          <Button component={Link} href="/dashboard/visitors/registration" leftSection={<IconUserPlus size={16} />} color="#014F86" radius="md">
            {t.registerVisitor}
          </Button>
        </Group>
      </Group>

      {/* Pilot order (Phase 1B): Needs attention -> Today -> KPIs/trends */}
      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Paper withBorder p="lg" radius="md" h="100%">
            <Stack gap="sm">
              <Stack gap={0}>
                <Title order={3} fz="h4">{t.needsAttention}</Title>
                <Text size="xs" c="dimmed">{t.needsAttentionHint}</Text>
              </Stack>
              {dashLoading ? (
                <Skeleton height={56} radius="md" />
              ) : dashError || !dash?.queues ? (
                <Alert color="red" variant="light" title={t.queueUnavailable}>
                  <Group>
                    <Button size="xs" variant="light" color="red" leftSection={<IconRotate size={14} />} onClick={() => refetchDash()}>
                      {t.retry}
                    </Button>
                  </Group>
                </Alert>
              ) : (
                <Group justify="space-between" wrap="wrap" gap="sm">
                  <Group gap="sm" wrap="nowrap">
                    <ThemeIcon size="lg" variant="light" color="orange" radius="md">
                      <IconShieldCheck size={20} aria-hidden="true" />
                    </ThemeIcon>
                    <Stack gap={0}>
                      <Group gap="xs" wrap="nowrap">
                        <Text fw={600}>{t.visitorApprovals}</Text>
                        <Badge color="orange" variant="light" size="lg" aria-label={`${t.visitorApprovals}: ${dash.queues.visitorApprovalsPending}`}>
                          {dash.queues.visitorApprovalsPending}
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed">
                        {t.lastUpdate}: {dash.generatedAt ? dayjs(dash.generatedAt).format("hh:mm A") : "—"}
                      </Text>
                    </Stack>
                  </Group>
                  <Button
                    component={Link}
                    href="/dashboard/visitors/approval?status=Pending"
                    variant="light"
                    color="orange"
                    radius="md"
                    leftSection={<IconEye size={16} />}
                  >
                    {t.reviewPending}
                  </Button>
                </Group>
              )}
            </Stack>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Paper withBorder p="lg" radius="md" h="100%">
            <Stack gap="sm">
              <Stack gap={0}>
                <Title order={3} fz="h4">{t.today}</Title>
                <Text size="xs" c="dimmed">{t.todayHint}</Text>
              </Stack>
              {dashLoading ? (
                <SimpleGrid cols={2} spacing="md">
                  <Skeleton height={48} radius="md" />
                  <Skeleton height={48} radius="md" />
                </SimpleGrid>
              ) : dashError || !dash?.today ? (
                <Group gap="xs">
                  <Text size="sm" c="dimmed">{t.queueUnavailable}</Text>
                  <Button size="xs" variant="light" color="red" leftSection={<IconRotate size={14} />} onClick={() => refetchDash()}>
                    {t.retry}
                  </Button>
                </Group>
              ) : (
                <SimpleGrid cols={2} spacing="md">
                  <Stack gap={0}>
                    <Text fw={800} fz="xl">{dash.today.visitorApprovalsRequested}</Text>
                    <Text size="xs" c="dimmed">{t.pendingRequestedToday}</Text>
                  </Stack>
                  <Stack gap={0}>
                    <Text fw={800} fz="xl">{dash.today.visitorsCheckedIn}</Text>
                    <Text size="xs" c="dimmed">{t.visitorsCheckedInToday}</Text>
                  </Stack>
                </SimpleGrid>
              )}
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>

      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="lg">
        {cards}
      </SimpleGrid>

      <ElectricityGauges language={lang} linkToRecords />

      <DashboardCharts billingData={dash?.billingData} financeData={dash?.financeData} bookingData={dash?.invoiceStatus} />

      <Building3DCard />

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="md">
            {/* Expense Overview */}
            <Paper radius="md" style={{           border: '2px solid #dee2e6', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)', height: '470px' }}>
               <Box p="lg">
                <Group justify="space-between">
                  <Stack gap={0}>
                    <Title order={3} c="#014F86">{t.expenses.title}</Title>
                    <Text size="xs" c="dimmed" fw={500}>{t.expenses.subtitle}</Text>
                  </Stack>
                  <Button component={Link} href="/dashboard/billing/expenses" variant="light" size="xs" color="blue" radius="md">{t.expenses.viewReport}</Button>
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
                      cursor={{ fill: 'transparent' }}
                      formatter={(value: any, name: any) => [`$${value}`, t.expenses.categories[name as keyof typeof t.expenses.categories] || name]}
                    />
                    <Legend iconType="square" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Bar dataKey="maintenance" name={t.expenses.categories.maintenance} stackId="1" fill="#014F86" maxBarSize={40} />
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
            <Paper radius="md" style={{           border: '2px solid #dee2e6', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)', minHeight: '470px' }}>
               <Box p="lg">
                <Group justify="space-between">
                  <Stack gap={0}>
                    <Title order={3} c="#014F86">{t.occupancy.title}</Title>
                    <Text size="xs" c="dimmed" fw={500}>{t.occupancy.subtitle}</Text>
                  </Stack>
                  <Button component={Link} href="/dashboard/reports/occupancy" variant="light" size="xs" color="blue" radius="md">{t.occupancy.viewDetail}</Button>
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
                        <Text ta="center" style={{ fontSize: '1.8rem', fontWeight: 900, lineHeight: 1.2 }}>{occupancyPct}%</Text>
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
      <Paper p="lg" radius="md" style={{ border: '2px solid #dee2e6', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)' }}>
        <Group justify="space-between" mb="md">
          <Stack gap={0}>
            <Title order={3} c="#014F86">Active Visitors</Title>
            <Text size="xs" c="dimmed" fw={500}>Currently on premises</Text>
          </Stack>
          <Button component={Link} href="/dashboard/visitors" variant="light" size="xs" color="blue" radius="md">View Detail</Button>
        </Group>
        
        <ListFilterPanel mt="md" mb="xl"
          onReset={() => {
            setVisitorNameFilter(null);
            setHostUnitFilter(null);
            setContactInfoFilter("");
            setTypeFilter(null);
            setPage(1);
          }}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <Select
              label={<Text fw={700} size="xs" mb={5}>{t.visitors.thName}</Text>}
              placeholder="Select Visitor"
              data={visitorNames}
              size="sm"
              radius="md"
              clearable
              searchable
              value={visitorNameFilter}
              onChange={setVisitorNameFilter}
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
              onChange={setHostUnitFilter}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
            <TextInput
              label={<Text fw={700} size="xs" mb={5}>{t.visitors.thContact}</Text>}
              placeholder="Enter contact info"
              size="sm"
              radius="md"
              value={contactInfoFilter}
              onChange={(e) => setContactInfoFilter(e.currentTarget.value)}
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
              onChange={setTypeFilter}
              styles={{ input: { backgroundColor: '#fff' } }}
            />
          </SimpleGrid>
        </ListFilterPanel>

        <ScrollArea mt="sm">
          <Table.ScrollContainer minWidth={760}>
          <Table verticalSpacing="md" horizontalSpacing="md" highlightOnHover>
            <Table.Thead bg="#014F86">
              <Table.Tr>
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
                <Table.Th data-actions-column fw={700} fz="sm" c="white" ta="right">{t.visitors.thActions}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {sortedVisitors.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage).map((visitor) => (
                <Table.Tr key={visitor.id}>
                  <Table.Td>
                    <Group gap="sm">
                      <ThemeIcon size="md" variant="light" color="blue" radius="md">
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
                      <ActionIcon component={Link} href={`/dashboard/visitors/history/${visitor.id}`} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>
                      <ActionIcon variant="subtle" color="blue" onClick={() => visitorCrud.openEdit(visitor.row)}><IconEdit size={16} /></ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => visitorCrud.confirmDelete(visitor.row)}><IconTrash size={16} /></ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
              {sortedVisitors.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={5} ta="center" py="xl">
                    <Text c="dimmed" size="sm">No active visitors found</Text>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
          </Table.ScrollContainer>
        </ScrollArea>
        
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">
            Showing {sortedVisitors.length === 0 ? 0 : (activePage - 1) * itemsPerPage + 1} to {Math.min(activePage * itemsPerPage, sortedVisitors.length)} of {sortedVisitors.length} entries
          </Text>
          <Pagination total={Math.ceil(sortedVisitors.length / itemsPerPage)} value={activePage} onChange={setPage} color="#014F86" />
        </Group>
      </Paper>
    </Stack>
  );
}
