"use client";

import Link from "next/link";
import { Button } from "@mantine/core";
import { IconArrowLeft, IconFileOff, IconRefresh, IconReport } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { RecordDetail } from "@/components/admin-ui/record-detail";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { DetailLoader } from "@/components/crud/detail-loader";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import styles from "./report-detail.module.css";

const metrics = {
  occupancy: { totalUnits: "Total units", occupied: "Occupied units", rate: "Occupancy rate" },
  maintenance: { requests: "Requests", orders: "Work orders", cost: "Total cost" },
  payment: { records: "Records", totalAmount: "Total amount", collected: "Collected" },
  visitor: { totalVisitors: "Visitors", mostVisited: "Most visited unit" },
};
type Report = Record<string, string | number> & { id: string; title: string; code: string };

export function ReportDetail({ type, id }: { type: keyof typeof metrics; id: string }) {
  const list = "/dashboard/reports/" + type;
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const query = useQuery({ queryKey: ["report", type], queryFn: () => api<Report[]>("/api/reports/" + type) });
  let decodedId = id;
  try { decodedId = decodeURIComponent(id); } catch { /* Keep the original ID if it is not URL encoded. */ }
  const row = query.data?.find(record => record.id === id) ?? query.data?.find(record => record.id === decodedId);
  if (query.isLoading) return <DetailLoader />;
  if (!row || query.isError) return <VisitorDetailLayout><div className={styles.page} lang={mm ? "my" : "en"}>
    <PageHeading breadcrumb={<VisitorBreadcrumb />} title={mm ? "အစီရင်ခံစာ အသေးစိတ်" : "Report details"}
      subtitle={mm ? "ရွေးချယ်ထားသော အစီရင်ခံစာကို ကြည့်ရှုပါ။" : "View the selected report."} />
    <section className={styles.empty} role={query.isError ? "alert" : "status"}>
      <span className={styles.icon}><IconFileOff size={28} stroke={1.6} aria-hidden="true" /></span>
      <h2>{query.isError ? (mm ? "အစီရင်ခံစာ ရယူ၍မရပါ" : "Unable to load report") : (mm ? "အစီရင်ခံစာ မတွေ့ပါ" : "Report unavailable")}</h2>
      <p>{query.isError ? (mm ? "ခဏအကြာတွင် ထပ်မံကြိုးစားပါ။" : "Please try again in a moment.") : (mm ? "ရွေးချယ်ထားသော ကာလအတွက် အစီရင်ခံစာ မရှိပါ။" : "This report is not available for the selected period.")}</p>
      <div className={styles.actions}>
        <Button component={Link} href={list} variant="light" color="#b0163f" leftSection={<IconArrowLeft size={16} />}>{mm ? "အစီရင်ခံစာများသို့ ပြန်သွားရန်" : "Back to reports"}</Button>
        {query.isError && <Button color="#b0163f" leftSection={<IconRefresh size={16} />} onClick={() => void query.refetch()}>{mm ? "ထပ်ကြိုးစားရန်" : "Try again"}</Button>}
      </div>
    </section>
  </div></VisitorDetailLayout>;
  const isDeliveryReport = type === "visitor" && row.id.startsWith("deliveries-");
  const fields = isDeliveryReport ? { totalVisitors: "Deliveries" } : metrics[type];
  const name = type.charAt(0).toUpperCase() + type.slice(1) + " Reports";
  return <VisitorDetailLayout>
    <RecordDetail title={row.title} subtitle={row.period || row.periodStart}
      breadcrumbs={[{ label: "Reports", href: "/dashboard/reports" }, { label: name, href: list }, { label: row.code }]}
      actions={type === "occupancy" && <Button component={Link} href={`/dashboard/buildings/${encodeURIComponent(row.id)}`} variant="light">View building</Button>}
      cards={[
        ...Object.entries(fields).map(([key, label]) => ({ metric: isDeliveryReport ? "deliveries" : key, label, value: row[key] })),
        { metric: "status", label: "Status", value: row.status },
      ]}>
      <SectionCard title="Report Information" variant="detail" iconTone="pink" icon={<IconReport size={18} />}>
        <Fields entries={[["Report code", row.code], ["Report", row.title], ["From", row.periodStart], ["Through", row.periodEnd]]} />
      </SectionCard>
      {type === "payment" && Number(row.records) === 0 && <section className={styles.notice} role="status">
        <span className={styles.noticeIcon}><IconFileOff size={20} stroke={1.7} aria-hidden="true" /></span>
        <div><h2>{mm ? "ဤကာလအတွက် မှတ်တမ်းမရှိသေးပါ" : "No records for this period"}</h2>
          <p>{mm ? "ရွေးချယ်ထားသော အစီရင်ခံစာတွင် ဤကာလအတွက် ငွေပေးချေမှုမှတ်တမ်း မရှိသေးပါ။" : "There are no records in this report for the selected period."}</p></div>
      </section>}
    </RecordDetail>
  </VisitorDetailLayout>;
}
