"use client";

import panelStyles from "@/components/dashboard/dashboard-panel.module.css";
import Link from "next/link";

import { Paper, Title, Text, Box, Group, Grid, useMantineTheme, Stack, Progress, Button } from '@mantine/core';
import { ReactNode } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Area,
  AreaChart
} from 'recharts';
import { DashboardChartContainer } from "@/components/dashboard/dashboard-chart-container";


const COLORS = ['var(--ayer-accent)', '#FF6B6B', '#FFA94D', '#607697'];
const BILLING_KEYS = ['utilities', 'bills', 'maintenance', 'other'] as const;

type ChartRow = Record<string, string | number>;

export function DashboardCharts({
  occupancyCard,
  billingData = [],
  financeData = [],
  bookingData = [],
}: {
  occupancyCard?: ReactNode;
  billingData?: ChartRow[];
  financeData?: ChartRow[];
  bookingData?: { name: string; value: number }[];
}) {
  const theme = useMantineTheme();
  const { lang } = useTranslation();

  const t = {
    en: {
      billingTrends: "Billing Trends",
      billingSub: "Monthly billed amounts",
      financeOverview: "Finance Overview",
      financeSub: "Income vs Expenses",
      bookingBills: "Invoice Bills",
      bookingSub: "Distribution of invoice bill statuses",
      labels: {
        utilities: "Utilities",
        bills: "Uncategorized",
        maintenance: "Maintenance",
        other: "Other",
        income: "Income",
        expense: "Expense",
        paid: "Paid",
        pending: "Pending",
        overdue: "Overdue",
        cancelled: "Cancelled"
      }
    },
    mm: {
      billingTrends: "ငွေတောင်းခံမှု အလားအလာများ",
      billingSub: "လစဉ် ငွေတောင်းခံမှု ဝင်ငွေ",
      financeOverview: "ဘဏ္ဍာရေး အကျဉ်းချုပ်",
      financeSub: "ဝင်ငွေ နှင့် အသုံးစရိတ်",
      bookingBills: "ငွေတောင်းခံလွှာများ",
      bookingSub: "ငွေတောင်းခံလွှာ အခြေအနေများ ပြသမှု",
      labels: {
        utilities: "အသုံးအဆောင်များ",
        bills: "အမျိုးအစားမခွဲထားသော ဘေလ်များ",
        maintenance: "ပြုပြင်ထိန်းသိမ်းမှု",
        other: "အခြား",
        income: "ဝင်ငွေ",
        expense: "အသုံးစရိတ်",
        paid: "ပေးချေပြီး",
        pending: "စောင့်ဆိုင်းဆဲ",
        overdue: "ရက်လွန်",
        cancelled: "ပယ်ဖျက်ပြီး"
      }
    }
  }[lang === "mm" ? "mm" : "en"];

  const invoiceTotal = bookingData.reduce((sum, item) => sum + item.value, 0);
  const translatedBookingData = bookingData.map(item => ({
    ...item,
    name: t.labels[item.name.toLowerCase() as keyof typeof t.labels] || item.name
  }));

  return (
    <Grid gutter="xl">
      {/* Finance Overview */}
      <Grid.Col span={{ base: 12, lg: 8 }}>
        <Paper radius="md" withBorder className={panelStyles.panel} style={{ overflow: "hidden", height: '470px' }}>
           <Box p="lg">
            <Group justify="space-between" wrap="nowrap">
              <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                <Title order={3} className="dashboard-heading" lineClamp={1}>{t.financeOverview}</Title>
                <Text size="xs" c="dimmed" fw={500} truncate="end">{t.financeSub}</Text>
              </Stack>
              <Button component={Link} href="/dashboard/reports/payment" variant="light" size="compact-xs" radius="md" style={{ flexShrink: 0 }}>View Detail</Button>
            </Group>
          </Box>
          <Box p="md" style={{ height: 'calc(22.75rem * var(--mantine-scale))' }}>
            <DashboardChartContainer>
              <BarChart data={financeData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9ecef" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  cursor={false}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="income" name={t.labels.income} fill="var(--ayer-accent)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                <Bar dataKey="expense" name={t.labels.expense} fill={theme.colors.red[5]} radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </DashboardChartContainer>
          </Box>
        </Paper>
      </Grid.Col>

      {/* Invoice Bills (Pie Chart) */}
      <Grid.Col span={{ base: 12, lg: 4 }}>
        <Paper radius="md" withBorder className={panelStyles.panel} style={{ overflow: "hidden", height: '470px' }}>
           <Box p="lg">
            <Group justify="space-between" wrap="nowrap">
              <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                <Title order={3} className="dashboard-heading" lineClamp={1}>{t.bookingBills}</Title>
                <Text size="xs" c="dimmed" fw={500} truncate="end">{t.bookingSub}</Text>
              </Stack>
              <Button component={Link} href="/dashboard/billing/invoice" variant="light" size="compact-xs" radius="md" style={{ flexShrink: 0 }}>View Detail</Button>
            </Group>
          </Box>
          <Box p="xl">
            <Box h={200} style={{ position: 'relative' }}>
              <DashboardChartContainer>
                <PieChart>
                  <Pie
                    data={translatedBookingData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {bookingData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  />
                </PieChart>
              </DashboardChartContainer>
              <Stack gap={0} align="center" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}>
                <Text ta="center" className="dashboard-chart-value">{invoiceTotal.toLocaleString("en-US")}</Text>
                <Text ta="center" size="xs" c="dimmed" fw={700} tt="uppercase" lts={1}>Total</Text>
              </Stack>
            </Box>
            
            <Stack gap="sm">
              {translatedBookingData.map((item, index) => {
                return (
                  <Group justify="space-between" mb={-5} key={item.name}>
                    <Group gap="xs">
                      <Box w={10} h={10} style={{ borderRadius: '50%', backgroundColor: COLORS[index % COLORS.length] }} />
                      <Text size="xs" fw={600}>{item.name}</Text>
                    </Group>
                    <Text size="xs" fw={800}>{item.value}</Text>
                  </Group>
                );
              })}
              <Progress.Root size="md" radius="xl" mt="xs">
                {translatedBookingData.map((item, index) => (
                  <Progress.Section 
                    key={item.name} 
                    value={invoiceTotal ? item.value / invoiceTotal * 100 : 0}
                    color={COLORS[index % COLORS.length]} 
                  />
                ))}
              </Progress.Root>
            </Stack>
          </Box>
        </Paper>
      </Grid.Col>

      {/* Occupancy Card slot */}
      {occupancyCard && (
        <Grid.Col span={{ base: 12, lg: 4 }}>
          {occupancyCard}
        </Grid.Col>
      )}

      {/* Billing Trends (Bar Chart) - moved to bottom */}
      <Grid.Col span={{ base: 12 }}>
        <Paper radius="md" withBorder className={panelStyles.panel} style={{ overflow: "hidden", height: '470px' }}>
           <Box p="lg">
            <Group justify="space-between" wrap="nowrap">
              <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                <Title order={3} className="dashboard-heading" lineClamp={1}>{t.billingTrends}</Title>
                <Text size="xs" c="dimmed" fw={500} truncate="end">{t.billingSub}</Text>
              </Stack>
              <Button component={Link} href="/dashboard/billing" variant="light" size="compact-xs" radius="md" style={{ flexShrink: 0 }}>View Detail</Button>
            </Group>
          </Box>
          <Box p="md" style={{ height: 'calc(22.75rem * var(--mantine-scale))' }}>
            <DashboardChartContainer>
              <BarChart data={billingData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9ecef" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  itemStyle={{ fontWeight: 600 }}
                  cursor={false}
                />
                <Legend iconType="square" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                {BILLING_KEYS.map((key, index) => (
                  <Bar key={key} dataKey={key} name={t.labels[key]} stackId="1" fill={COLORS[index]} maxBarSize={40}>
                    {billingData.map((row, rowIndex) => {
                      const isTop = Number(row[key]) > 0 && BILLING_KEYS.slice(index + 1).every(next => !(Number(row[next]) > 0));
                      return <Cell key={rowIndex} {...({ radius: isTop ? [4, 4, 0, 0] : [0, 0, 0, 0] } as Record<string, unknown>)} />;
                    })}
                  </Bar>
                ))}
              </BarChart>
            </DashboardChartContainer>
          </Box>
        </Paper>
      </Grid.Col>
    </Grid>
  );
}

export function ExpenseChart({ monthlyExpenseData, categories }: {
  monthlyExpenseData: ChartRow[];
  categories: Record<"maintenance" | "utilities" | "salary" | "marketing" | "other", string>;
}) {
  return (
  <DashboardChartContainer>
    <BarChart data={monthlyExpenseData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9ecef" />
      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#868e96', fontSize: 12 }} />
      <Tooltip
        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
        cursor={false}
        formatter={(value, name) => [`$${value}`, categories[name as keyof typeof categories] || name]}
      />
      <Legend iconType="square" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
      <Bar dataKey="maintenance" name={categories.maintenance} stackId="1" fill="var(--ayer-accent)" maxBarSize={40} />
      <Bar dataKey="utilities" name={categories.utilities} stackId="1" fill="#FF6B6B" maxBarSize={40} />
      <Bar dataKey="salary" name={categories.salary} stackId="1" fill="#607697" maxBarSize={40} />
      <Bar dataKey="marketing" name={categories.marketing} stackId="1" fill="#FFA94D" maxBarSize={40} />
      <Bar dataKey="other" name={categories.other} stackId="1" fill="#7048E8" maxBarSize={40} radius={[4, 4, 0, 0]} />
    </BarChart>
  </DashboardChartContainer>
  );
}
