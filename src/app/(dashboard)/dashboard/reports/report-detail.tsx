"use client";

import Link from "next/link";
import { Button } from "@mantine/core";
import { IconReport } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { RecordDetail } from "@/components/admin-ui/record-detail";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { DetailLoader } from "@/components/crud/detail-loader";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";

const metrics = {
  occupancy: { totalUnits: "Total units", occupied: "Occupied units", rate: "Occupancy rate" },
  maintenance: { requests: "Requests", orders: "Work orders", cost: "Total cost" },
  payment: { records: "Records", totalAmount: "Total amount", collected: "Collected" },
  visitor: { totalVisitors: "Visitors", mostVisited: "Most visited unit" },
};
type Report = Record<string, string | number> & { id: string; title: string; code: string };

export function ReportDetail({ type, id }: { type: keyof typeof metrics; id: string }) {
  const list = "/dashboard/reports/" + type;
  const query = useQuery({ queryKey: ["report", type], queryFn: () => api<Report[]>("/api/reports/" + type) });
  const row = query.data?.find(record => record.id === id);
  if (query.isLoading) return <DetailLoader />;
  if (!row || query.isError) return <div role="alert">
    {query.isError ? <>Could not load this report. <Button onClick={() => void query.refetch()}>Retry</Button></> : "Report unavailable for this period."}
    {" "}<Link href={list}>Back to reports</Link>
  </div>;
  const fields = type === "visitor" && id.startsWith("deliveries-") ? { totalVisitors: "Deliveries" } : metrics[type];
  const name = type.charAt(0).toUpperCase() + type.slice(1) + " Reports";
  return <VisitorDetailLayout>
    <RecordDetail title={row.title} subtitle={row.period || row.periodStart}
      breadcrumbs={[{ label: "Reports", href: "/dashboard/reports" }, { label: name, href: list }, { label: row.code }]}
      actions={type === "occupancy" && <Button component={Link} href={`/dashboard/buildings/${encodeURIComponent(row.id)}`} variant="light">View building</Button>}
      cards={[...Object.entries(fields).map(([key, label]) => ({ label, value: row[key] })), { label: "Status", value: row.status }]}>
      <SectionCard title="Report Information" variant="detail" iconTone="pink" icon={<IconReport size={18} />}>
        <Fields entries={[["Report code", row.code], ["Report", row.title], ["From", row.periodStart], ["Through", row.periodEnd]]} />
      </SectionCard>
    </RecordDetail>
  </VisitorDetailLayout>;
}
