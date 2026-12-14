"use client";

import { Alert, Text } from "@mantine/core";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { useTranslation } from "@/hooks/useTranslation";
import type { ResourceRow } from "@/lib/client/use-resource";
import styles from "./resource-list-summary.module.css";

export function ResourceListSummary({ rows, loading, error, statuses }: {
  rows: ResourceRow[];
  loading: boolean;
  error: unknown;
  statuses: string[];
}) {
  const { lang } = useTranslation();
  const unavailable = loading || Boolean(error);
  const cards = [
    { label: lang === "mm" ? "ဖော်ပြထားသော စာရင်း" : "Loaded records", value: rows.length },
    ...statuses.map((status) => ({
      label: status,
      value: rows.filter((row) => String(row.status ?? "").toLowerCase() === status.toLowerCase()).length,
    })),
  ];

  return <>
    {error ? <Alert color="red" title={lang === "mm" ? "အချက်အလက် မရရှိပါ" : "Unable to load records"}>
      {lang === "mm" ? "ခဏနေရင် ပြန်စမ်းပါ။" : "Please try again or check your connection."}
    </Alert> : null}
    <StatisticCards cards={cards.map((card, index) => ({ label: card.label, value: unavailable ? "—" : card.value.toLocaleString(),
      note: unavailable ? undefined : index === 0 ? `${rows.length.toLocaleString()} entries` : rows.length ? `${Math.round(card.value / rows.length * 100)}%` : "—",
      tone: index === 0 ? styles.totalBadge : undefined }))}
      classes={{ container: styles.summary, card: styles.stat, label: styles.label, valueRow: styles.valueRow, value: styles.value, badge: styles.badge }} />
    {!unavailable && rows.length >= 5000 ? <Text size="sm" c="dimmed">
      {lang === "mm" ? "စာရင်း ၅,၀၀၀ အထိသာ ဖော်ပြထားပါသည်။" : "Showing counts for the first 5,000 records loaded."}
    </Text> : null}
  </>;
}
