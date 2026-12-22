"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Title, Paper, Group, Stack, Text, SimpleGrid, ThemeIcon, UnstyledButton } from "@mantine/core";
import {
  IconCash, IconChevronRight, IconDoorEnter, IconHome, IconMinus, IconReportAnalytics, IconTools, IconTrendingDown, IconTrendingUp,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";

type Overview = {
  reports: {
    occupancy: { rate: number; occupied: number; total: number };
    revenue: { value: string; diff: number };
    efficiency: { rate: number | null; diff: number | null };
  };
};

const translations = {
  en: {
    title: "Analytics & Reports",
    subtitle: "Monitor property performance and financial health metrics.",
    stats: {
      occupancy: { label: "Occupancy Rate", detail: (o: number, t: number) => `${o} of ${t} units occupied` },
      revenue: { label: "Revenue This Month", detail: "Completed payments received" },
      efficiency: { label: "Maintenance Efficiency", detail: "Requests completed this month", none: "No requests this month" },
    },
    vsLastMonth: (v: string) => `${v} vs last month`,
    reportsTitle: "Detailed reports",
    reports: {
      "management-centre": ["Management Centre", "Executive, financial and operational reports"],
      payment: ["Payment Report", "Payments received, methods and status"],
      occupancy: ["Occupancy Report", "Unit status by building and floor"],
      maintenance: ["Maintenance Report", "Requests, priorities and technicians"],
      visitor: ["Visitor Report", "Visitor entries and exits"],
    },
  },
  mm: {
    title: "ပိုင်းခြားစိတ်ဖြာချက်များနှင့် အစီရင်ခံစာများ",
    subtitle: "အိမ်ခြံမြေ စွမ်းဆောင်ရည်နှင့် ဘဏ္ဍာရေးဆိုင်ရာ အခြေအနေများကို စောင့်ကြည့်ပါ။",
    stats: {
      occupancy: { label: "နေထိုင်မှုနှုန်း", detail: (o: number, t: number) => `အခန်း ${t} ခန်းအနက် ${o} ခန်း လူနေ` },
      revenue: { label: "ယခုလ ဝင်ငွေ", detail: "ပြီးစီးသော ငွေပေးချေမှုများ" },
      efficiency: { label: "ပြုပြင်ထိန်းသိမ်းမှု စွမ်းဆောင်ရည်", detail: "ယခုလ ပြီးစီးသော တောင်းဆိုချက်", none: "ယခုလ တောင်းဆိုချက် မရှိပါ" },
    },
    vsLastMonth: (v: string) => `ပြီးခဲ့သည့်လနှင့်ယှဉ်လျှင် ${v}`,
    reportsTitle: "အသေးစိတ် အစီရင်ခံစာများ",
    reports: {
      "management-centre": ["စီမံခန့်ခွဲမှု ဗဟိုဌာန", "ဘဏ္ဍာရေးနှင့် လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများ"],
      payment: ["ငွေပေးချေမှု အစီရင်ခံစာ", "ရရှိငွေ၊ ပေးချေနည်းနှင့် အခြေအနေ"],
      occupancy: ["နေထိုင်မှု အစီရင်ခံစာ", "အဆောက်အအုံ၊ အထပ်အလိုက် အခန်းအခြေအနေ"],
      maintenance: ["ပြုပြင်ထိန်းသိမ်းမှု အစီရင်ခံစာ", "တောင်းဆိုချက်၊ ဦးစားပေးနှင့် ပြုပြင်သူ"],
      visitor: ["ဧည့်သည် အစီရင်ခံစာ", "ဧည့်သည် ဝင်/ထွက် မှတ်တမ်း"],
    },
  },
};

const REPORT_LINKS = [
  { key: "management-centre", icon: IconReportAnalytics, color: "pink" },
  { key: "payment", icon: IconCash, color: "green" },
  { key: "occupancy", icon: IconHome, color: "blue" },
  { key: "maintenance", icon: IconTools, color: "orange" },
  { key: "visitor", icon: IconDoorEnter, color: "grape" },
] as const;

/** "+12%" / "-3.5 pts" style trend line; flat or unknown shows a neutral dash. */
function Trend({ diff, unit, label }: { diff: number | null; unit: string; label: (v: string) => string }) {
  if (diff == null) return null;
  const up = diff > 0, down = diff < 0;
  const Icon = up ? IconTrendingUp : down ? IconTrendingDown : IconMinus;
  const color = up ? "green.6" : down ? "red.6" : "dimmed";
  return (
    <Group gap={4} mt={4}>
      <Icon size={14} color={`var(--mantine-color-${up ? "green-6" : down ? "red-6" : "gray-6"})`} />
      <Text size="xs" c={color} fw={500}>{label(`${up ? "+" : ""}${diff}${unit}`)}</Text>
    </Group>
  );
}

export default function ReportsPage() {
  const { lang } = useTranslation();
  const t = translations[lang === "mm" ? "mm" : "en"];
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Overview>("/api/dashboard") });
  const r = data?.reports;

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb title={t.title} />
      <Stack gap={0}>
        <Title order={2} c="#b0163f">{t.title}</Title>
        <Text c="dimmed" size="sm">{t.subtitle}</Text>
      </Stack>

      <StatisticCards cards={[
        { metric: "occupancy", label: t.stats.occupancy.label, value: r ? `${r.occupancy.rate}%` : "?", description: r ? t.stats.occupancy.detail(r.occupancy.occupied, r.occupancy.total) : undefined },
        { metric: "revenue", label: t.stats.revenue.label, value: r?.revenue.value ?? "?", description: r ? <Trend diff={r.revenue.diff} unit="%" label={t.vsLastMonth} /> : undefined },
        { metric: "efficiency", label: t.stats.efficiency.label, value: !r ? "?" : r.efficiency.rate == null ? "?" : `${r.efficiency.rate}%`, description: !r ? undefined : r.efficiency.rate == null ? t.stats.efficiency.none : r.efficiency.diff == null ? t.stats.efficiency.detail : <Trend diff={r.efficiency.diff} unit=" pts" label={t.vsLastMonth} /> },
      ]} />

      <Stack gap="sm">
        <Title order={4}>{t.reportsTitle}</Title>
        <SimpleGrid cols={{ base: 1, sm: 2, xl: 4 }} spacing="md">
          {REPORT_LINKS.map(({ key, icon: Icon, color }) => {
            const [label, desc] = t.reports[key];
            return (
              <UnstyledButton key={key} component={Link} href={`/dashboard/reports/${key}`}>
                <Paper p="md" radius="md" withBorder shadow="xs">
                  <Group wrap="nowrap">
                    <ThemeIcon color={color} variant="light" size={40} radius="md"><Icon size={22} /></ThemeIcon>
                    <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                      <Text fw={700} size="sm">{label}</Text>
                      <Text size="xs" c="dimmed">{desc}</Text>
                    </Stack>
                    <IconChevronRight size={18} color="var(--mantine-color-gray-5)" />
                  </Group>
                </Paper>
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
      </Stack>
    </Stack>
  );
}
