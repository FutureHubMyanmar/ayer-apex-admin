"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { appDayjs } from "@/lib/date-time";
import { Chart, Metrics, Records, ReportFrame, ReportTabs, red, slate, amber, percent, type Data } from "../report-ui";

const occupancy = "Occupancy Analysis";
const maintenance = "Maintenance Performance";
const visitors = "Visitor Statistics";

function Operations({ data, scope, tab, tower }: { data: Data; scope: string; tab: string; tower: string }) {
  if (tab === occupancy) {
    const rows = data.occupancy.map(r => ({ ...r, rate: percent(r.occupied, r.units) })).sort((a,b) => b.units - a.units);
    const withUnits = rows.filter(r => r.units > 0);
    const sum = (key: "units" | "occupied" | "available" | "other") => rows.reduce((n, r) => n + r[key], 0);
    const today = appDayjs(data.generatedAt).format("YYYY-MM-DD");
    return <>
      <Metrics items={[
        ["occupancyRate", "Occupancy rate", percent(sum("occupied"), sum("units")), "Current unit status"],
        ["occupied", "Occupied", sum("occupied"), "Units in use"],
        ["other", "Other statuses", sum("other"), "Including reserved units"],
      ]} />
      <Chart title={occupancy} note={"Unit status on " + today + ", regardless of the reporting month." + (withUnits.length > 10 ? " Chart shows the 10 largest towers." : "")}
        rows={withUnits.slice(0,10)} axis="tower" series={[["occupied","Occupied",slate],["available","Available",red],["other","Other",amber]]} />
      <Records title="Current occupancy by tower" scope={scope.split(" · ")[0] + " · " + today} rows={rows}
        columns={{ tower: "Tower", units: "Total units", occupied: "Occupied", available: "Available", other: "Other", rate: "Occupancy" }} />
    </>;
  }
  if (tab === maintenance && data.maintenance) {
    const rows = data.maintenance.map(r => ({ ...r, rate: percent(r.completed, r.requests) }));
    const sum = (key: "requests" | "completed" | "open" | "awaitingApproval") => rows.reduce((n,r) => n + r[key], 0);
    return <>
      <Metrics items={[
        ["requests", "Requests", sum("requests"), "Opened this period"],
        ["completed", "Completion rate", percent(sum("completed"), sum("requests")), sum("completed") + " completed"],
        ["open", "Open", sum("open"), sum("awaitingApproval") + " more awaiting approval"],
        ["preventiveSchedules", "Preventive schedules", data.preventiveSchedules ?? "—", tower ? "Tower assignment unavailable" : "Due this period · all towers"],
      ]} />
      <Chart title={maintenance} note={"Current status of requests raised in the period, excluding cancelled, declined and VIP visits." + (rows.length > 10 ? " Chart shows the 10 busiest categories." : "")}
        rows={rows.slice(0,10)} axis="category" series={[["completed","Completed",slate],["open","Open",amber],["awaitingApproval","Awaiting approval",red]]} />
      <Records title="Requests by category" scope={scope} rows={rows}
        serviceSummary={{ from: data.end.slice(0, 7) + "-01", to: data.end, tower }}
        columns={{ category: "Category", requests: "Requests", completed: "Completed", open: "Open", awaitingApproval: "Awaiting approval", rate: "Completion", cost: "Cost" }} />
    </>;
  }
  const rows = data.visitors.map(r => ({ ...r, day: appDayjs(r.day).format("D MMM") }));
  const sum = (key: "checkIns" | "checkOuts" | "passes" | "deliveries") => rows.reduce((n, r) => n + r[key], 0);
  const peak = rows.reduce((best, r) => r.checkIns > best.checkIns ? r : best);
  return <>
    <Metrics items={[
      ["checkIns", "Check-ins", sum("checkIns"), peak.checkIns ? "Busiest day · " + peak.day : "No recorded entries"],
      ["checkOuts", "Check-outs", sum("checkOuts"), "Recorded departures"],
      ["passes", "Visitor passes", sum("passes"), "Validity starts in period"],
      ["deliveries", "Deliveries", sum("deliveries"), "Recorded arrivals"],
    ]} />
    <Chart title={visitors} note="Daily traffic by event date. Passes are listed separately from actual check-ins."
      rows={rows} axis="day" series={[["checkIns","Check-ins",red],["checkOuts","Check-outs",slate],["deliveries","Deliveries",amber]]} />
    <Records title="Daily traffic" scope={scope} rows={rows.slice().reverse()}
      columns={{ day: "Date", checkIns: "Check-ins", checkOuts: "Check-outs", passes: "Passes starting", deliveries: "Deliveries" }} />
  </>;
}

export default function OperationalReportsPage() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "maintenance" ? maintenance : occupancy);
  const active = (data: Data) => tab === maintenance && !data.maintenance ? occupancy : tab;
  return <ReportFrame reportTabs={data => <ReportTabs names={data.maintenance ? [occupancy, maintenance, visitors] : [occupancy, visitors]} active={active(data)} onChange={setTab} />}>
    {(data, scope, query) => <Operations data={data} scope={scope} tab={active(data)} tower={new URLSearchParams(query).get("tower") ?? ""} />}
  </ReportFrame>;
}
