"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { IconBolt, IconReceipt } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { APP_TIME_ZONE, appDayjs } from "@/lib/date-time";
import type { ElectricitySummary } from "@/lib/server/electricity-summary";
import type { UtilityBillScope } from "@/lib/utility-bills";
import styles from "./electricity-gauges.module.css";

export const electricitySummaryQueryKey = ["electricity-summary"] as const;

const messages = {
  en: {
    title: "Electricity usage and bills",
    power: "Average power for the billing month",
    bill: "Electricity bill total",
    scope: "Utility bill records",
    sample: "Sample",
    all: "All records",
    records: "View Utility Bills",
    measuredUsage: (energy: string, hours: string, count: number) => `${energy} kWh from ${count} ${count === 1 ? "bill" : "bills"} ÷ ${hours} hours`,
    billCount: (count: number, month: string) => `${count} recorded ${count === 1 ? "bill" : "bills"} · ${month}`,
    noBills: (month: string) => `No electricity bills recorded for ${month}.`,
    noReadings: (month: string) => `No electricity readings in kWh for ${month}.`,
    loading: "Loading electricity data…",
    error: "Could not load electricity data.",
    retry: "Retry",
  },
  mm: {
    title: "အဆောက်အအုံ လျှပ်စစ်သုံးစွဲမှုနှင့် မီတာခ",
    power: "လစဉ် ပျမ်းမျှ လျှပ်စစ်သုံးအား",
    bill: "မီတာခ စုစုပေါင်း",
    scope: "ပြမည့် မီတာဘေလ်မှတ်တမ်းများ",
    sample: "နမူနာ",
    all: "မှတ်တမ်းအားလုံး",
    records: "မီတာဘေလ်များ ကြည့်ရန်",
    measuredUsage: (energy: string, hours: string, count: number) => `ဘေလ် ${count} စောင်မှ ${energy} kWh ÷ ${hours} နာရီ`,
    billCount: (count: number, month: string) => `${month} · မီတာဘေလ် ${count} စောင်`,
    noBills: (month: string) => `${month} အတွက် မီတာဘေလ် မရှိသေးပါ။`,
    noReadings: (month: string) => `${month} အတွက် kWh မှတ်တမ်း မရှိသေးပါ။`,
    loading: "လျှပ်စစ်အချက်အလက် ရယူနေသည်…",
    error: "လျှပ်စစ်အချက်အလက် ရယူ၍မရပါ။",
    retry: "ပြန်ကြိုးစားရန်",
  },
};

function scaleMaximum(value: number) {
  if (value < 1) return 1;
  const target = value * 1.15;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  return [1, 2, 5, 10].map((step) => step * magnitude)
    .find((limit) => Number.isFinite(limit) && limit >= target) ?? value;
}

function GaugeCard({ label, value, valueLabel, description, locale, icon }: {
  label: string;
  value: number | null;
  valueLabel: string | null;
  description: string;
  locale: string;
  icon: ReactNode;
}) {
  const maximum = value === null ? undefined : scaleMaximum(value);
  const angle = value === null || maximum === undefined ? undefined : (value / maximum) * 180 - 90;
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });

  return (
    <Paper p={{ base: "sm", sm: "md" }} radius="md" withBorder className={styles.card}>
      <Stack gap="sm" align="center">
        <Group gap={8} wrap="nowrap" className={styles.cardHeading}>
          <ThemeIcon className={styles.icon} variant="light" radius="md" size={30} aria-hidden="true">{icon}</ThemeIcon>
          <Text fw={700} size="sm">{label}</Text>
        </Group>
        <div className={styles.instrument}>
          <div
            className={styles.dial}
            role={value === null ? undefined : "meter"}
            aria-label={value === null ? undefined : label}
            aria-valuemin={value === null ? undefined : 0}
            aria-valuemax={maximum}
            aria-valuenow={value ?? undefined}
            aria-valuetext={valueLabel ?? undefined}
            aria-hidden={value === null || undefined}
          >
            <div className={styles.arcClip}><div className={styles.arc} data-empty={value === null || undefined} /></div>
            {angle !== undefined && <div className={styles.needle} style={{ transform: `translateX(-50%) rotate(${angle}deg)` }} />}
            <div className={styles.pin} />
          </div>
          {maximum !== undefined && (
            <div className={styles.scale} aria-hidden="true">
              <span>{compact.format(0)}</span>
              <span>{compact.format(maximum)}</span>
            </div>
          )}
        </div>
        <Stack gap={3} align="center">
          <Text className={`${styles.value} dashboard-chart-value`} aria-hidden={value !== null || undefined}>{valueLabel ?? "—"}</Text>
          <Text className={styles.description} ta="center" size="xs" c="dimmed">{description}</Text>
        </Stack>
      </Stack>
    </Paper>
  );
}

export function ElectricityGauges({ language, selection, linkToRecords = false }: {
  language: string;
  selection?: { scope: UtilityBillScope | null; onChange: (scope: UtilityBillScope) => void };
  linkToRecords?: boolean;
}) {
  const [preferredScope, setPreferredScope] = useState<UtilityBillScope>();
  const requestedScope = selection?.scope ?? preferredScope;
  const locale = language === "mm" ? "my" : "en";
  const t = messages[language === "mm" ? "mm" : "en"];
  const query = useQuery({
    queryKey: [...electricitySummaryQueryKey, requestedScope ?? "auto"],
    queryFn: () => api<ElectricitySummary>(requestedScope ? `/api/billing/electricity-summary?scope=${requestedScope}` : "/api/billing/electricity-summary"),
    enabled: selection?.scope !== null,
  });
  const { power, billing } = query.data ?? {};
  const powerValue = power?.averageKw ?? null;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const monthFormat = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: APP_TIME_ZONE });
  const month = billing ? monthFormat.format(appDayjs(`${billing.month}-01`).toDate()) : "";
  const emptyDescription = query.isPending ? t.loading : t.error;
  const powerDescription = power?.energyKwh != null
    ? t.measuredUsage(number.format(power.energyKwh), number.format(power.hours), power.readingCount)
    : billing ? t.noReadings(month) : emptyDescription;

  return (
    <Paper component="section" p={{ base: "sm", sm: "md" }} radius="md" withBorder className={styles.panel}>
      <Stack gap="md">
        <Group justify="space-between" gap="xs">
          <Title order={3} className="dashboard-heading">{t.title}</Title>
          <Group gap="xs">
            <SegmentedControl
              size="xs"
              classNames={{ indicator: styles.scopeIndicator, label: styles.scopeLabel }}
              role="radiogroup"
              aria-label={t.scope}
              value={requestedScope ?? query.data?.scope ?? "all"}
              onChange={(value) => (selection?.onChange ?? setPreferredScope)(value === "sample" ? "sample" : "all")}
              data={[{ value: "sample", label: t.sample }, { value: "all", label: t.all }]}
            />
            {linkToRecords && <Button component={Link} href="/dashboard/billing/utilities" size="xs" variant="light">{t.records}</Button>}
            {query.isError && <Button size="xs" variant="light" onClick={() => void query.refetch()}>{t.retry}</Button>}
          </Group>
        </Group>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <GaugeCard
            label={t.power}
            icon={<IconBolt size={17} aria-hidden="true" />}
            locale={locale}
            value={powerValue}
            valueLabel={powerValue === null ? null : `${number.format(powerValue)} kW`}
            description={powerDescription}
          />
          <GaugeCard
            label={t.bill}
            icon={<IconReceipt size={17} aria-hidden="true" />}
            locale={locale}
            value={billing?.amount ?? null}
            valueLabel={billing?.formattedAmount ?? null}
            description={billing ? (billing.count ? t.billCount(billing.count, month) : t.noBills(month)) : emptyDescription}
          />
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}
