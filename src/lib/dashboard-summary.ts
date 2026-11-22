/** Aggregate-only dashboard payload. Never includes editable records or credentials. */
export type DashboardSummary = {
  total: number;
  thisMonth: number;
  activity: "created" | "updated" | "logged";
  statuses: { name: string; value: number }[];
  trend: { month: string; value: number }[];
  generatedAt: string;
};
