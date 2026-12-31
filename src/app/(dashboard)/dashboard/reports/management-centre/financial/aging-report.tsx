"use client";

import { useState } from "react";
import { ActionIcon, Alert, Button, Group, Select, TextInput, VisuallyHidden } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconChevronRight, IconSearch } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { AdminModal } from "@/components/admin-ui/admin-modal";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import { ListExportButtons } from "@/components/crud/list-export-buttons";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import type { AgingBill, AgingDetails } from "@/lib/server/management-aging";
import { Chart, Metrics, number, percent, red, type Data } from "../report-ui";
import s from "../management.module.css";
import a from "./aging-report.module.css";

type Props = { data: Data; scope: string; query: string };
const date = (value: string) => appDayjs(value).format("D MMM YYYY");
const days = (n: number) => number(n) + (n === 1 ? " day" : " days");

function dueStatus(age: number | null) {
  if (age === null) return "No due date";
  if (age === 0) return "Due on report date";
  return age > 0 ? days(age) + " overdue" : "Due in " + days(-age);
}

function charge(bill: AgingBill) {
  if (bill.items.length) return bill.items.map(item => item.description).join(" / ");
  return [bill.category, bill.reference].filter(Boolean).join(" · ");
}

function BillBreakdown({ bill, currency }: { bill: AgingBill; currency: string }) {
  return <div className={a.breakdown}>
    <dl>
      <div><dt>Issued</dt><dd>{date(bill.issued)}</dd></div>
      <div><dt>Due date</dt><dd>{bill.due ? date(bill.due) : "Not set"}</dd></div>
      <div><dt>Billed</dt><dd>{number(bill.billed)}</dd></div>
      <div><dt>Collected</dt><dd>{number(bill.paid)}</dd></div>
      <div><dt>Still due</dt><dd>{number(bill.outstanding)} {currency}</dd></div>
    </dl>
    {bill.items.length ? <ul>{bill.items.map((item, i) =>
      <li key={i}><span>{item.description} × {number(item.quantity)}</span><strong>{number(item.amount)}</strong></li>
    )}</ul> : <p>{bill.category}{bill.reference && (bill.category === "Late fees" ? " · Original invoice " : " · ") + bill.reference}</p>}
  </div>;
}

function BillTable({ result, currency, page, setPage }: {
  result?: AgingDetails; currency: string; page: number; setPage: (page: number) => void;
}) {
  const [expanded, setExpanded] = useState(new Set<string>());
  function toggle(bill: AgingBill) {
    setExpanded(current => {
      const next = new Set(current);
      if (next.has(bill.key)) next.delete(bill.key);
      else next.add(bill.key);
      return next;
    });
  }
  const unit = (bill: AgingBill) => <span className={a.identity}>{bill.unit || "Unassigned"}<small>{bill.tower}</small></span>;
  const reason = (bill: AgingBill) => <span className={a.reason}><strong>{bill.code}</strong><small>{charge(bill)}</small></span>;
  const status = (bill: AgingBill) => <span className={a.status}>
    <span data-overdue={bill.age != null && bill.age > 0}>{dueStatus(bill.age)}</span>
    <small>{bill.due ? date(bill.due) : days(bill.daysSinceIssue) + " since issue"}</small>
  </span>;
  const amount = (bill: AgingBill) => <span className={a.amount}>{number(bill.outstanding)}</span>;
  const columns: DataTableColumn<AgingBill>[] = [
    { key: "unit", label: "Unit / Tower", render: unit },
    { key: "charge", label: "Bill / Charge", render: reason },
    { key: "status", label: "Due status", render: status },
    { key: "outstanding", label: "Still due (" + currency + ")", align: "right", render: amount },
    { key: "actions", label: <VisuallyHidden>Details</VisuallyHidden>, align: "center", render: bill =>
      <ActionIcon variant="subtle" color="gray" aria-label={"Bill details for " + bill.code}
        aria-expanded={expanded.has(bill.key)} onClick={() => toggle(bill)}>
        <IconChevronRight size={17} aria-hidden />
      </ActionIcon> },
  ];
  const total = result?.total ?? 0;
  const first = (page - 1) * DEFAULT_PAGE_SIZE + 1;
  return <div className={a.list}>
    <ResponsiveDataTable label="Unpaid bills" columns={columns} rows={result?.rows ?? []} rowKey={bill => bill.key}
      maxBodyHeight="min(54dvh, 480px)" loading={!result} onRowClick={toggle}
      message={result && !total ? "No unpaid bills match this selection." : undefined}
      renderRowDetails={bill => expanded.has(bill.key) ? <BillBreakdown bill={bill} currency={currency} /> : null}
      renderMobileCard={bill => <button type="button" className={a.card} aria-expanded={expanded.has(bill.key)} onClick={() => toggle(bill)}>
        {unit(bill)}{reason(bill)}{status(bill)}{amount(bill)}<IconChevronRight size={17} aria-hidden />
      </button>}
      footer={total > DEFAULT_PAGE_SIZE && <span>Showing {number(first)} to {number(Math.min(page * DEFAULT_PAGE_SIZE, total))} of {number(total)} bills</span>}
      pagination={total > DEFAULT_PAGE_SIZE ? {
        page, totalPages: Math.ceil(total / DEFAULT_PAGE_SIZE), onChange: setPage,
        label: "Unpaid bills pagination", previousLabel: "Previous page", nextLabel: "Next page", pageLabel: n => "Page " + n,
      } : undefined} />
  </div>;
}

function UnpaidBills({ data, scope, query, initial }: Props & { initial: string }) {
  const [band, setBand] = useState(initial);
  const [search, setSearch] = useState("");
  const [term] = useDebouncedValue(search.trim(), 250);
  const [page, setPage] = useState(1);
  const params = new URLSearchParams(query);
  params.set("asOf", data.generatedAt);
  params.set("band", band);
  params.set("q", term);
  const url = "/api/reports/management-centre/aging?" + params;
  const details = useQuery({
    queryKey: ["management-aging", url, page],
    queryFn: ({ signal }) => api<AgingDetails>(url + "&page=" + page, { signal }),
    retry: false, staleTime: 30000,
  });
  const result = details.data;
  const pending = search.trim() !== term;
  const groups = [{ value: "all", label: "All unpaid bills" }, ...data.aging.map(b => ({ value: b.id, label: b.band }))];
  const exportRows = async () => {
    const all = await api<AgingDetails>(url + "&export=1");
    return all.rows.map(b => ({
      tower: b.tower, unit: b.unit, billNo: b.code, charge: charge(b), issued: b.issued, dueDate: b.due,
      daysOverdue: b.age == null ? "No due date" : Math.max(b.age, 0), daysSinceIssue: b.daysSinceIssue,
      billed: b.billed, collected: b.paid, outstanding: b.outstanding,
    }));
  };
  return <div className={a.details}>
    <div className={a.filters}>
      <Select aria-label="Age group" data={groups} value={band} allowDeselect={false}
        onChange={value => { if (value) { setBand(value); setPage(1); } }} />
      <TextInput className={a.search} aria-label="Search bills" leftSection={<IconSearch size={17} />} placeholder="Search unit, bill number or charge"
        value={search} maxLength={120} onChange={event => { setSearch(event.currentTarget.value); setPage(1); }} />
      <ListExportButtons title={groups.find(g => g.value === band)?.label + " · " + scope}
        disabled={pending || !result?.total} source={{ rows: exportRows, columns: [
          "tower", "unit", "billNo", "charge", "issued", "dueDate", "daysOverdue", "daysSinceIssue", "billed", "collected", "outstanding",
        ] }} />
    </div>
    {details.isError ? <Alert color="red" title="Unable to load bills">
      {details.error.message} <Button variant="subtle" onClick={() => details.refetch()}>Retry</Button>
    </Alert> : <>
      {result && !pending && <Group className={a.summary} justify="space-between" gap="xs" aria-live="polite">
        <span>{number(result.total)} {result.total === 1 ? "bill" : "bills"} · As of {date(data.end)}</span>
        <strong>Outstanding · {number(result.outstanding)} {data.currency}</strong>
      </Group>}
      <BillTable key={url + page} result={pending ? undefined : result} currency={data.currency} page={page} setPage={setPage} />
    </>}
  </div>;
}

export function AgingReport(props: Props) {
  const { data, scope } = props;
  const [selected, setSelected] = useState<string | null>(null);
  const bills = data.aging.reduce((sum, r) => sum + r.bills, 0);
  const rows = data.aging.map(r => ({ ...r, share: percent(r.outstanding, data.outstanding) }));
  const oldest = rows.find(r => r.id === "90-plus")!;
  const undated = rows.find(r => r.id === "undated")!;
  const exportRows = rows.map(r => ({ Age: r.band, "Unpaid Bill Count": r.bills, Outstanding: r.outstanding, Share: r.share }));
  return <>
    <Metrics items={[
      ["outstanding", "Outstanding", data.outstanding, number(bills) + " unpaid bills"],
      ["overdue", "Overdue", data.overdue, percent(data.overdue, data.outstanding) + " of outstanding"],
      ["over90", "Over 90 days", oldest.outstanding, number(oldest.bills) + " bills"],
      ["undated", "No due date", undated.outstanding, "Excluded from overdue"],
    ]} />
    <div className={a.overview}>
      <Chart title="Outstanding & Aging Analysis" note={"Days past due as of " + date(data.end) + ". Select an age group in the table to see its bills."}
        rows={rows} axis="band" series={[["outstanding","Outstanding",red]]} />
      <section className={s.records}>
        <Group justify="space-between" px="md" py="sm" gap="xs">
          <h2>Balance by age</h2>
          <Group gap="xs">
            <Button size="xs" variant="light" color={red} disabled={!bills} onClick={() => setSelected("all")}>View all bills</Button>
            <ListExportButtons title={"Balance by age · " + scope} source={{ rows: exportRows, columns: ["Age", "Unpaid Bill Count", "Outstanding", "Share"] }} />
          </Group>
        </Group>
        <div className={s.scroll}>
          <table aria-label="Balance by age" className={a.groups}>
            <thead><tr><th>Age</th><th>Unpaid Bill Count</th><th>Outstanding</th><th>Share</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.id} data-active={r.bills > 0}
              onClick={r.bills ? () => setSelected(r.id) : undefined}>
              <td>{r.bills ? <button type="button" aria-label={"View bills · " + r.band} aria-haspopup="dialog">
                {r.band}<IconChevronRight size={15} aria-hidden />
              </button> : r.band}</td>
              <td>{number(r.bills)}</td><td>{number(r.outstanding)}</td><td>{r.share}</td>
            </tr>)}</tbody>
            <tfoot><tr><td>Total</td><td>{number(bills)}</td><td>{number(data.outstanding)}</td><td>{bills ? "100%" : "—"}</td></tr></tfoot>
          </table>
        </div>
      </section>
    </div>
    <AdminModal opened={selected !== null} onClose={() => setSelected(null)} size={1060} title="Unpaid bill details">
      {selected && <UnpaidBills {...props} initial={selected} />}
    </AdminModal>
  </>;
}
