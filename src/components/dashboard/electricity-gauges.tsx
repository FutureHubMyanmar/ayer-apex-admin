"use client";

import panelStyles from "@/components/dashboard/dashboard-panel.module.css";
import { useMemo } from "react";

import { useState, type ReactNode } from "react";
import { Button, Group, Paper, SegmentedControl, SimpleGrid, Stack, Text, ThemeIcon } from "@mantine/core";
import { IconBolt, IconReceipt } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { APP_TIME_ZONE, appDayjs } from "@/lib/date-time";
import type { ElectricitySummary } from "@/lib/server/electricity-summary";
import type { meterReading } from "@/lib/electricity-meter";
import type { UtilityBillScope } from "@/lib/utility-bills";
import styles from "./electricity-gauges.module.css";
import { DashboardCard } from "./dashboard-card";

export const electricitySummaryQueryKey = ["electricity-summary"] as const;

const messages = {
  en: {
    live: "Real Time",
    livePower: "Power Consumption",
    liveCost: "Electricity Bill",
    totalPower: "Total Power Consumption",
    totalBill: "Total Electricity Bill",
    title: "Electricity usage and bills",
    power: "Average power for the billing month",
    bill: "Electricity bill total",
    scope: "Utility bill records",
    sample: "Sample",
    all: "All Records",
    records: "View Detail",
    measuredUsage: (energy: string, hours: string, count: number) => `${energy} kWh from ${count} ${count === 1 ? "bill" : "bills"} ÷ ${hours} hours`,
    billCount: (count: number, month: string) => `${count} recorded ${count === 1 ? "bill" : "bills"} · ${month}`,
    noBills: (month: string) => `No electricity bills recorded for ${month}.`,
    noReadings: (month: string) => `No electricity readings in kWh for ${month}.`,
    loading: "Loading electricity data…",
    error: "Could not load electricity data.",
    retry: "Retry",
  },
  mm: {
    live: "လက်ရှိ",
    livePower: "လျှပ်စစ်သုံးအား",
    liveCost: "မီတာခ",
    totalPower: "စုစုပေါင်း လျှပ်စစ်သုံးစွဲမှု",
    totalBill: "စုစုပေါင်း မီတာခ",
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

function GaugeCard({ label, value, valueLabel, description, locale, icon, capacity, numberedScale }: {
  numberedScale?: boolean;
  capacity?: number;
  label: string;
  value: number | null;
  valueLabel: string | null;
  description?: string;
  locale: string;
  icon: ReactNode;
}) {
  const maximum = capacity ?? (value === null ? undefined : scaleMaximum(value));
  const dialValue = value === null || maximum === undefined ? undefined : Math.min(maximum, Math.max(0, value));
  const angle = dialValue === undefined || maximum === undefined ? undefined : (dialValue / maximum) * 180 - 90;
  const compact = useMemo(() => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: numberedScale ? 2 : 1 }), [locale, numberedScale]);

  return (
    <Paper p={{ base: "sm", sm: "md" }} radius="md" withBorder className={`${panelStyles.panel} ${styles.card}`}>
      <Stack gap="sm" align="center">
        <Group gap={8} wrap="nowrap" className={styles.cardHeading}>
          {icon && <ThemeIcon className={styles.icon} variant="light" radius="md" size={30} aria-hidden="true">{icon}</ThemeIcon>}
          <Text size="sm">{label}</Text>
        </Group>
        <div className={styles.instrument} data-numbered={numberedScale || undefined}>
          <div
            className={styles.dial}
            role={value === null ? undefined : "meter"}
            aria-label={value === null ? undefined : label}
            aria-valuemin={value === null ? undefined : 0}
            aria-valuemax={value === null ? undefined : maximum}
            aria-valuenow={dialValue}
            aria-valuetext={valueLabel ?? undefined}
            aria-hidden={value === null || undefined}
          >
            <div className={styles.arcClip}><div className={styles.arc} data-empty={value === null || undefined} /></div>
            {numberedScale && maximum !== undefined && (
              <svg className={styles.graduations} viewBox="0 0 200 100" aria-hidden="true">
                {Array.from({ length: 21 }, (_, index) => (
                  <line key={index} x1="100" x2="100" y1="26" y2={index % 5 === 0 ? 36 : 31}
                    stroke="currentColor" strokeWidth={index % 5 === 0 ? 2 : 1}
                    transform={`rotate(${index * 9 - 90} 100 100)`} />
                ))}
                {[1, 2, 3].map(quarter => {
                  const radians = quarter * Math.PI / 4;
                  return (
                    <text key={quarter} x={100 - 116 * Math.cos(radians)} y={100 - 116 * Math.sin(radians)}
                      textAnchor="middle" dominantBaseline="central" fill="currentColor">
                      {compact.format(maximum * quarter / 4)}
                    </text>
                  );
                })}
              </svg>
            )}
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
          {description && <Text className={styles.description} ta="center" size="xs" c="dimmed">{description}</Text>}
        </Stack>
      </Stack>
    </Paper>
  );
}

function useElectricitySummary(scope: UtilityBillScope, enabled = true) {
  return useQuery({
    queryKey: [...electricitySummaryQueryKey, scope],
    queryFn: () => api<ElectricitySummary>(`/api/billing/electricity-summary?scope=${scope}`),
    enabled,
    refetchInterval: 60000,
  });
}

function ExecutiveMeter({ label, value, display, mm }: {
  label: string; value: number | null; display: string | null; mm: boolean;
}) {
  const max = scaleMaximum(value ?? 0);
  const level = Math.max(0, Math.min(1, (value ?? 0) / max));
  const scale = new Intl.NumberFormat(mm ? "my" : "en", { notation: "compact" });
  return <div className={styles.meter}>
    <svg viewBox="0 0 210 126" role="img" aria-label={label + " " + (display ?? "—")}>
      <g transform="translate(105 98)">
        <path d="M-86 0A86 86 0 0 1 86 0" stroke="#eee9ed" strokeWidth="13" fill="none" strokeLinecap="round" />
        {level > 0 && <path d="M-86 0A86 86 0 0 1 86 0" stroke="#b7293c" strokeWidth="13" fill="none"
          strokeLinecap="round" pathLength="100" strokeDasharray={`${100 * level} 100`} />}
        {Array.from({ length: 41 }, (_, i) =>
          <path key={i} d={i % 10 ? "M-72 0h4" : "M-72 0h8"} transform={`rotate(${4.5 * i})`} stroke="#9d949e" />)}
        {value !== null && <path d="M-65 0L2 -3V3Z" fill="#852336" transform={`rotate(${180 * level})`} />}
        <circle r="6" stroke="#fff" strokeWidth="3" fill="#a82035" />
      </g>
      {value !== null && <g fontSize="12" textAnchor="middle" fill="#635a66">
        <text x="19" y="122">{scale.format(0)}</text><text x="191" y="122">{scale.format(max)}</text>
      </g>}
    </svg>
    <div>
      <small>{label}</small>
      <strong>{display ?? "—"}</strong>
      {value !== null && <small>{mm ? "စကေး၏ " : ""}{Math.round(level * 100)}%{mm ? "" : " of scale"}</small>}
    </div>
  </div>;
}

export function ExecutiveElectricity({ language, className, headerClassName }: {
  language: string; className: string; headerClassName: string;
}) {
  const mm = language === "mm";
  const t = messages[mm ? "mm" : "en"];
  const query = useElectricitySummary("all");
  const energy = query.data?.power.energyKwh ?? null;
  const bill = query.data?.billing;
  return <DashboardCard title={t.title} className={`${styles.executive} ${className}`} headerClassName={headerClassName} href="/dashboard/billing/utilities"
    linkLabel={mm ? t.records : "View billing"}
    action={query.isError && <Button size="xs" variant="light" onClick={() => void query.refetch()}>{t.retry}</Button>}>
    {query.isError && <p role="alert">{t.error}</p>}
    <div className={styles.meters} aria-busy={query.isPending}>
      <ExecutiveMeter mm={mm} label={mm ? t.livePower : "Power consumption"} value={energy}
        display={energy === null ? null : energy.toLocaleString(mm ? "my" : "en", { maximumFractionDigits: 2 }) + " kWh"} />
      <ExecutiveMeter mm={mm} label={mm ? t.liveCost : "Electricity bill"} value={bill?.amount ?? null}
        display={bill?.formattedAmount ?? null} />
    </div>
  </DashboardCard>;
}

export function ElectricityGauges({ language, initialScope, fixedScope, linkToRecords = false, liveMeter = false, solidScope = false, dense = false, compact = false, showHeader = !compact }: {
  dense?: boolean;
  compact?: boolean;
  showHeader?: boolean;
  solidScope?: boolean;
  liveMeter?: boolean;
  language: string;
  initialScope?: UtilityBillScope;
  fixedScope?: UtilityBillScope;
  linkToRecords?: boolean;
}) {
  const [preferredScope, setPreferredScope] = useState<UtilityBillScope | undefined>(initialScope);
  const [live, setLive] = useState(liveMeter);
  const requestedScope = live ? "all" : fixedScope ?? preferredScope ?? "all";
  const locale = language === "mm" ? "my" : "en";
  const t = messages[language === "mm" ? "mm" : "en"];
  const query = useElectricitySummary(requestedScope, !live);
  const meter = useQuery({
    queryKey: [...electricitySummaryQueryKey, "live"],
    queryFn: () => api<ReturnType<typeof meterReading>>("/api/billing/live-electricity", { signal: AbortSignal.timeout(18000) }),
    enabled: live,
    refetchInterval: 2000,
    retry: false,
  });
  const reading = meter.isError ? undefined : meter.data;
  const liveWatts = reading?.watts ?? 0;
  const liveAmount = reading?.amountKyat ?? 0;
  const powerCapacity = reading ? Math.max(100, reading.total * reading.wattsPerSwitch) : 100;
  const costCapacity = reading && reading.pricePerWatt > 0 ? powerCapacity * reading.pricePerWatt : 1;
  const liveNumber = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 7 }), [locale]);
  const current = live ? meter : query;
  const { power, billing } = query.data ?? {};
  const allRecords = requestedScope === "all";
  const powerValue = (allRecords ? power?.energyKwh : power?.averageKw) ?? null;
  const number = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
  const monthFormat = useMemo(() => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: APP_TIME_ZONE }), [locale]);
  const month = billing ? monthFormat.format(appDayjs(`${billing.month}-01`).toDate()) : "";
  const emptyDescription = query.isPending ? t.loading : t.error;
  const powerDescription = power?.energyKwh != null
    ? t.measuredUsage(number.format(power.energyKwh), number.format(power.hours), power.readingCount)
    : billing ? t.noReadings(month) : emptyDescription;

  return (
    <DashboardCard title={t.title} headingLevel={2} showHeader={showHeader} compact={compact}
      href={linkToRecords ? "/dashboard/billing/utilities" : undefined}
      linkLabel={language === "mm" ? "အသေးစိတ်" : "View details"}
      className={`${styles.panel} ${compact && !showHeader ? styles.noPadding : !compact && dense ? styles.dense : ""}`}
      headerClassName={styles.header}
      action={<Group gap="xs">
            {!fixedScope && <SegmentedControl
              size="xs"
              color={solidScope ? "var(--ayer-accent)" : undefined}
              classNames={solidScope ? undefined : { indicator: styles.scopeIndicator, label: styles.scopeLabel }}
              role="radiogroup"
              aria-label={t.scope}
              value={live ? "live" : requestedScope ?? query.data?.scope ?? "all"}
              onChange={(value) => {
                setLive(value === "live");
                if (value !== "live") setPreferredScope(value === "sample" ? "sample" : "all");
              }}
              data={[
                liveMeter ? { value: "live", label: t.live } : { value: "sample", label: t.sample },
                { value: "all", label: t.all },
              ]}
            />}
            {current.isError && <Button size="xs" variant="light" onClick={() => void current.refetch()}>{t.retry}</Button>}
          </Group>}>
      <Stack gap={compact ? 2 : dense ? "xs" : "md"}>
        {!showHeader && current.isError && <Button size="xs" variant="light" onClick={() => void current.refetch()}>{t.retry}</Button>}
        {live ? <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <GaugeCard
            label={t.livePower}
            numberedScale
            icon={<IconBolt size={17} aria-hidden="true" />}
            locale={locale}
            capacity={powerCapacity}
            value={liveWatts}
            valueLabel={`${number.format(liveWatts)} W`}
          />
          <GaugeCard
            label={t.liveCost}
            icon={<IconReceipt size={17} aria-hidden="true" />}
            locale={locale}
            capacity={costCapacity}
            value={liveAmount}
            valueLabel={`${liveNumber.format(liveAmount)} Ks`}
          />
        </SimpleGrid> : <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={compact ? 0 : "sm"}>
          <GaugeCard
            label={allRecords ? t.totalPower : t.power}
            numberedScale
            icon={compact ? null : <IconBolt size={17} aria-hidden="true" />}
            locale={locale}
            value={powerValue}
            valueLabel={powerValue === null ? null : `${number.format(powerValue)} ${allRecords ? "kWh" : "kW"}`}
            description={allRecords ? undefined : powerDescription}
          />
          <GaugeCard
            label={allRecords ? t.totalBill : t.bill}
            numberedScale
            icon={compact ? null : <IconReceipt size={17} aria-hidden="true" />}
            locale={locale}
            value={billing?.amount ?? null}
            valueLabel={billing?.formattedAmount ?? null}
            description={allRecords ? undefined : billing ? (billing.count ? t.billCount(billing.count, month) : t.noBills(month)) : emptyDescription}
          />
        </SimpleGrid>}
      </Stack>
    </DashboardCard>
  );
}
