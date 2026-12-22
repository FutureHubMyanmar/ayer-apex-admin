import { appDayjs } from "@/lib/date-time";
import { billingCategory } from "@/lib/invoice-charge";

export const agingBands = [
  { id: "current", band: "Not yet overdue", min: null, max: 0 },
  { id: "1-30", band: "1–30 days", min: 1, max: 30 },
  { id: "31-60", band: "31–60 days", min: 31, max: 60 },
  { id: "61-90", band: "61–90 days", min: 61, max: 90 },
  { id: "90-plus", band: "Over 90 days", min: 91, max: null },
  { id: "undated", band: "No due date", min: null, max: null },
] as const;

export function agingBand(age: number | null) {
  return agingBands.find(b => age == null ? b.id === "undated" :
    (b.min == null || age >= b.min) && (b.max == null || age <= b.max))!;
}

export type LedgerRow = {
  day: string; building: string | null; age: number | null; category: string | null;
  billed: number; remaining: number; count: number; cash: number;
  items: { description: string; cents: number }[] | null;
};

const totals = () => ({ bills: 0, billed: 0, collected: 0, outstanding: 0 });
function add(row: ReturnType<typeof totals>, count: number, amount: number, remaining: number) {
  row.bills += count;
  row.billed += amount;
  row.collected += amount - remaining;
  row.outstanding += remaining;
}
function amounts<T extends ReturnType<typeof totals>>(r: T) {
  return { ...r, billed: r.billed / 100, collected: r.collected / 100, outstanding: r.outstanding / 100 };
}

// Receipts apply to whole invoices. Split the balance by line value, rounding
// cumulative shares so the final category receives exactly the remaining cents.
function splitBill(row: LedgerRow, types: Map<string, string>) {
  const parts = new Map<string, number>();
  for (const item of row.items ?? []) {
    const name = billingCategory(item.description, types);
    parts.set(name, (parts.get(name) ?? 0) + item.cents);
  }
  const total = [...parts.values()].reduce((sum, n) => sum + n, 0);
  if (!total || total !== row.billed) {
    return [{ name: row.category ?? "Other invoices", amount: row.billed, remaining: row.remaining }];
  }
  let cumulative = 0, assigned = 0;
  return [...parts].map(([name, amount]) => {
    cumulative += amount;
    const share = Math.round(row.remaining * (cumulative / total));
    const remaining = share - assigned;
    assigned = share;
    return { name, amount, remaining };
  });
}

export function financialSummary(rows: LedgerRow[], end: string, buildings: Map<string, string>, types: Map<string, string>) {
  const last = appDayjs(end);
  const start = last.startOf("month");
  const selected = start.format("YYYY-MM");
  const monthly = Array.from({ length: 6 }, (_, i) => ({
    month: start.subtract(5 - i, "month").format("YYYY-MM"), ...totals(), cash: 0,
  }));
  const weekly = [];
  const weekByDay = new Map<string, ReturnType<typeof totals>>();
  for (let day = start; !day.isAfter(last); ) {
    const sunday = day.add((7 - day.day()) % 7, "day");
    const finish = sunday.isAfter(last) ? last : sunday;
    const week = { week: (day.isSame(finish, "day") ? "" : day.format("D") + "–") + finish.format("D MMM"), ...totals() };
    weekly.push(week);
    for (; !day.isAfter(finish); day = day.add(1, "day")) weekByDay.set(day.format("YYYY-MM-DD"), week);
  }
  const aging = new Map(agingBands.map(({ id, band }) => [id, { id, band, bills: 0, outstanding: 0 }]));
  const categories = new Map<string, ReturnType<typeof totals>>();
  const towers = new Map([...buildings].map(([id, tower]) => [id, { tower, ...totals() }]));
  let overdue = 0, outstanding = 0;
  for (const row of rows) {
    const month = monthly.find(m => m.month === row.day.slice(0, 7));
    if (month) {
      month.cash += row.cash;
      add(month, row.count, row.billed, row.remaining);
    }
    if (row.remaining > 0) {
      const age = row.age;
      const group = aging.get(agingBand(age).id)!;
      group.bills += row.count;
      group.outstanding += row.remaining;
      outstanding += row.remaining;
      if (age != null && age > 0) overdue += row.remaining;
    }
    if (!row.count || !row.day.startsWith(selected)) continue;
    const week = weekByDay.get(row.day)!;
    add(week, row.count, row.billed, row.remaining);
    const id = row.building ?? "";
    const tower = towers.get(id) ?? { tower: "Unassigned", ...totals() };
    add(tower, row.count, row.billed, row.remaining);
    towers.set(id, tower);
    for (const part of splitBill(row, types)) {
      const entry = categories.get(part.name) ?? totals();
      add(entry, row.count, part.amount, part.remaining);
      categories.set(part.name, entry);
    }
  }
  return {
    monthly: monthly.map(m => ({ ...amounts(m), cash: m.cash / 100 })),
    weekly: weekly.map(amounts),
    aging: [...aging.values()].map(a => ({ ...a, outstanding: a.outstanding / 100 })),
    overdue: overdue / 100, outstanding: outstanding / 100,
    byType: [...categories].map(([type, entry]) => ({ type, ...amounts(entry) })).sort((a,b) => b.billed - a.billed),
    towers: [...towers.values()].map(amounts).sort((a,b) => b.billed - a.billed),
  };
}
