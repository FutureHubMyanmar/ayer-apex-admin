"use client";

import { Alert, Text } from "@mantine/core";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { useTranslation } from "@/hooks/useTranslation";
import type { ResourceRow } from "@/lib/client/use-resource";

export function ResourceListSummary({ rows, stats, loading, error, statuses, resource }: {
  rows: ResourceRow[];
  stats?: { total: number; counts: Record<string, number> };
  loading: boolean;
  error: unknown;
  statuses: string[];
  resource: "floors" | "buildings" | "facilities" | "units" | "residents" | "records";
}) {
  const { lang } = useTranslation();
  const unavailable = loading || Boolean(error);
  const total = stats?.total ?? rows.length;
  const cards = [
    { label: lang === "mm" ? "ဖော်ပြထားသော စာရင်း" : "Loaded records", value: total },
    ...statuses.map((status) => ({
      label: status,
      value: stats ? Object.entries(stats.counts).reduce((sum, [key, count]) =>
        sum + (key.toLowerCase() === status.toLowerCase() ? count : 0), 0) : rows.filter((row) => String(row.status ?? "").toLowerCase() === status.toLowerCase()).length,
    })),
  ];

  return <>
    {error ? <Alert color="red" title={lang === "mm" ? "အချက်အလက် မရရှိပါ" : "Unable to load records"}>
      {lang === "mm" ? "ခဏနေရင် ပြန်စမ်းပါ။" : "Please try again or check your connection."}
    </Alert> : null}
    <StatisticCards cards={cards.map((card, index) => ({ metric: index === 0 ? resource : card.label, label: card.label, value: unavailable ? "—" : card.value.toLocaleString(),
      note: unavailable ? undefined : index === 0 ? `${total.toLocaleString()} entries` : total ? `${Math.round(card.value / total * 100)}%` : "—",
      tone: index === 0 ? "neutral" : /inactive|closed|cancel|reject/i.test(card.label) ? "error" : /active|occupied|open|approved|completed/i.test(card.label) ? "success" : /maintenance|pending/i.test(card.label) ? "warning" : "info" }))} />
    {!unavailable && !stats && total >= 5000 ? <Text size="sm" c="dimmed">
      {lang === "mm" ? "စာရင်း ၅,၀၀၀ အထိသာ ဖော်ပြထားပါသည်။" : "Showing counts for the first 5,000 records loaded."}
    </Text> : null}
  </>;
}
