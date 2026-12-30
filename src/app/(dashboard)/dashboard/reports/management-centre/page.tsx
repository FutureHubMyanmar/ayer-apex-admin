"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { IconChevronRight } from "@tabler/icons-react";
import { Chart, Metrics, ReportFrame, Records, blue, teal, number, percent, monthLabel, type Data } from "./report-ui";
import s from "./management.module.css";

function Overview({ data, scope, query }: { data: Data; scope: string; query: string }) {
  const latest = data.monthly.at(-1)!;
  const monthly = data.monthly.map(m => ({ ...m, month: monthLabel(m.month) }));
  const units = data.occupancy.reduce((sum, r) => sum + r.units, 0);
  const occupied = data.occupancy.reduce((sum, r) => sum + r.occupied, 0);
  const open = data.maintenance?.reduce((sum, r) => sum + r.open, 0);
  const visits = data.visitors.reduce((sum,r) => sum + r.checkIns, 0);
  const base = "/dashboard/reports/management-centre/";
  return <>
    <Metrics items={[
      ["Billed this period", latest.billed, number(latest.bills) + " bills issued"],
      ["Collected on these bills", latest.collected, percent(latest.collected, latest.billed) + " collected"],
      ["Outstanding", data.outstanding, number(data.overdue) + " overdue · all periods"],
      ["Occupancy today", percent(occupied, units), number(occupied) + " of " + number(units) + " units"],
    ]} />
    <div className={s.split}>
      <Chart title="Billing and cash receipts" note="Six months ending in the selected period. Receipts include payments on earlier bills."
        rows={monthly} axis="month" series={[["billed","Billed",blue],["cash","Cash received",teal]]} />
      <section className={s.panel}>
        <h2>Management summary</h2>
        <p>Activity for the selected period</p>
        <dl className={s.brief}>
          <div><dt>Cash received</dt><dd>{number(latest.cash)}</dd></div>
          <div><dt>Unpaid on new bills</dt><dd>{number(latest.outstanding)}</dd></div>
          {open != null && <div><dt>New requests still open</dt><dd>{number(open)}</dd></div>}
          <div><dt>Visitor check-ins</dt><dd>{number(visits)}</dd></div>
        </dl>
        <Link className={s.jump} href={base + "financial?" + query}>Financial Reports <IconChevronRight size={16} /></Link>
        <Link className={s.jump} href={base + "operational?" + query}>Operational Reports <IconChevronRight size={16} /></Link>
      </section>
    </div>
    <Records title="Monthly summary" scope={scope} rows={monthly.slice().reverse()}
      columns={{ month: "Month", bills: "Bill Count", billed: "Billed", collected: "Collected on bills", outstanding: "Still due", cash: "Cash received" }} />
  </>;
}

export default function ExecutiveOverviewPage() {
  const status = useQuery({
    queryKey: ["dashboard-builder-status"],
    queryFn: () => api<{ enabled: boolean }>("/api/management-dashboards/status"),
    retry: false,
  });
  return <ReportFrame>{(data, scope, query) => <>
    {status.data?.enabled && <Link href="/dashboard/reports/management-centre/dashboards">Management Dashboard</Link>}
    <Overview data={data} scope={scope} query={query} />
  </>}</ReportFrame>;
}
