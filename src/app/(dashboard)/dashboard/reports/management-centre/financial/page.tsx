"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Chart, Metrics, Records, ReportFrame, ReportTabs, red, slate, number, percent, monthLabel, type Data } from "../report-ui";
import { AgingReport } from "./aging-report";

const weekly = "Weekly Billing Analysis";
const byType = "Revenue & Collection by Bill Type";
const monthly = "Monthly Revenue Comparison";
const aging = "Outstanding & Aging Analysis";
const tower = "Tower-wise Financial Performance";
const tabs = [byType, monthly, aging, tower];

function Analysis({ data, scope, tab }: { data: Data; scope: string; tab: string }) {
  const latest = data.monthly.at(-1)!;
  const previous = data.monthly.at(-2)!;
  const change = previous.billed ? percent(latest.billed - previous.billed, previous.billed) : "No prior billing";
  const group = tab === weekly ? { key: "week", label: "Week", rows: data.weekly, note: "Weeks run Monday to Sunday and are limited to the selected month." }
    : tab === byType ? { key: "type", label: "Bill type", rows: data.byType, note: "Payments on mixed invoices are split in proportion to each line’s value." }
    : { key: "tower", label: "Tower", rows: data.towers, note: "Towers are ranked by billed amount." };
  const rows = group.rows.map(r => ({ ...r, rate: percent(r.collected, r.billed) }));
  const chartRows = tab === tower ? rows.filter(r => r.bills > 0) : rows;
  const months = data.monthly.map((m, i, all) => {
    const prior = all[i - 1]?.billed;
    return { ...m, month: monthLabel(m.month), change: prior ? percent(m.billed - prior, prior) : "—" };
  });
  return <>
    <Metrics items={[
      ["billed", "Billed", latest.billed, number(latest.bills) + " bills issued"],
      ["collected", "Collected", latest.collected, "On selected bills"],
      ["outstanding", "Still due", latest.outstanding, "On selected bills"],
      tab === monthly ? ["billingChange", "Billing change", change, "Compared with previous month"] :
        ["collectionRate", "Collection rate", percent(latest.collected, latest.billed), "Of billed amount"],
    ]} />
    {tab === monthly ? <>
      <Chart title={monthly} note="Billed revenue by issue month and completed receipts by payment month. The current month is month to date."
        rows={months} axis="month" series={[["billed","Billed",red],["cash","Cash received",slate]]} />
      <Records title="Monthly performance" scope={scope} rows={months.slice().reverse()}
        columns={{ month: "Month", billed: "Billed", change: "Billing change", cash: "Cash received", collected: "Collected on bills", outstanding: "Still due" }} />
    </> : <>
      <Chart title={tab} note={group.note + " Collections apply to bills issued in this period." + (chartRows.length > 10 ? " Chart shows the top 10." : "")}
        rows={chartRows.slice(0,10)} axis={group.key} series={[["billed","Billed",red],["collected","Collected",slate]]} />
      <Records title={"Billing by " + group.label.toLowerCase()} scope={scope} rows={rows}
        columns={{ [group.key]: group.label, ...(tab === byType ? {} : { bills: "Bill Count" }), billed: "Billed", collected: "Collected", outstanding: "Still due", rate: "Collection rate" }} />
    </>}
  </>;
}

export default function FinancialReportsPage() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "aging" ? aging : byType);
  return <ReportFrame reportTabs={() => <ReportTabs names={tabs} active={tab} onChange={setTab} />}>
    {(data, scope, query) => tab === aging
      ? <AgingReport key={query} data={data} scope={scope} query={query} />
      : <Analysis data={data} scope={scope} tab={tab} />}
  </ReportFrame>;
}
