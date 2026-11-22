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

export async function summarizeRecords(
  delegate: SummaryDelegate,
  options: {
    where: Where;
    dateField: string;
    statusField?: string;
    activity?: DashboardSummary["activity"];
    trend: boolean;
    now?: Date;
  },
): Promise<DashboardSummary> {
  const now = dayjs(options.now ?? new Date());
  const start = now.startOf("month");
  const inMonth = (from: typeof start): Where => ({
    AND: [options.where, { [options.dateField]: { gte: from.toDate(), lt: from.add(1, "month").toDate() } }],
  });
  const months = options.trend
    ? Array.from({ length: 6 }, (_, index) => start.subtract(5 - index, "month"))
    : [];
  const [total, thisMonth, groups, trend] = await Promise.all([
    delegate.count({ where: options.where }),
    delegate.count({ where: inMonth(start) }),
    options.statusField
      ? delegate.groupBy({ by: [options.statusField], where: options.where, _count: { _all: true } })
      : Promise.resolve([]),
    Promise.all(months.map(async month => ({
      month: month.format("YYYY-MM"),
      value: await delegate.count({ where: inMonth(month) }),
    }))),
  ]);
  return {
    total,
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
