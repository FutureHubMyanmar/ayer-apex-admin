import type { DashboardSummary } from "@/lib/dashboard-summary";
import { appDayjs as dayjs } from "@/lib/date-time";
import type { Session } from "next-auth";
import { assertCan } from "./crud";
import type { ResourceDef } from "./resources/types";

type Where = Record<string, unknown>;
export type SummaryDelegate = {
  count: (args: { where: Where }) => Promise<number>;
  groupBy: (args: { by: string[]; where: Where; _count: { _all: true } }) => Promise<Record<string, unknown>[]>;
};

/** Uses the same permissions, fixed filters and staff scope as the resource list. */
export function dashboardScope(def: ResourceDef, session: Session): Where {
  assertCan(def, session, "read");
  return { AND: [def.where ?? {}, def.whereForSession?.(session) ?? {}] };
}

// All cards in one response share a single Myanmar month boundary.
export function summaryPeriod(date = new Date()) {
  const now = dayjs(date);
  return { now, start: now.startOf("month") };
}

export async function summarizeRecords(
  delegate: SummaryDelegate,
  options: {
    where: Where;
    dateField: string;
    statusField?: string;
    activity?: DashboardSummary["activity"];
    trend: boolean;
    now?: Date;
    period?: ReturnType<typeof summaryPeriod>;
  },
): Promise<DashboardSummary> {
  const { now, start } = options.period ?? summaryPeriod(options.now);
  const inMonth = (from: typeof start): Where => ({
    AND: [options.where, { [options.dateField]: { gte: from.toDate(), lt: from.add(1, "month").toDate() } }],
  });
  const months = options.trend
    ? Array.from({ length: 6 }, (_, index) => start.subtract(5 - index, "month"))
    : [];
  // Status groups cover every row, including null. Reuse the current month in the trend.
  const current = delegate.count({ where: inMonth(start) });
  const [count, thisMonth, groups, trend] = await Promise.all([
    options.statusField ? undefined : delegate.count({ where: options.where }),
    current,
    options.statusField
      ? delegate.groupBy({ by: [options.statusField], where: options.where, _count: { _all: true } })
      : Promise.resolve([]),
    Promise.all(months.map(async month => ({
      month: month.format("YYYY-MM"),
      value: await (month.valueOf() === start.valueOf() ? current : delegate.count({ where: inMonth(month) })),
    }))),
  ]);
  return {
    total: count ?? groups.reduce((sum, group) => sum + (group._count as { _all: number })._all, 0),
    thisMonth,
    activity: options.activity ?? "created",
    statuses: groups.map(group => ({
      name: String(group[options.statusField!] ?? "Unspecified"),
      value: (group._count as { _all: number })._all,
    })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)),
    trend,
    generatedAt: now.toISOString(),
  };
}
