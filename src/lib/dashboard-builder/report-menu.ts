type Item = { id: string; name: string };

export const financeDashboards = [
  { id: "system-finance", key: "financial-1-type" },
  { id: "system-finance-monthly", key: "financial-2-monthly" },
  { id: "system-finance-aging", key: "financial-3-aging" },
  { id: "system-finance-tower", key: "financial-4-tower" },
] as const;

export function financeDashboardCopy(id: string, personal: Item[]) {
  const definition = financeDashboards.find(item => item.id === id);
  return definition && personal.find(item => item.id.startsWith("report-" + definition.key + "-"));
}

// A report has one menu entry. Prefer its editable copy over the read-only default.
export function dashboardMenuItems(personal: Item[], system: Item[] = []) {
  const finance = financeDashboards.flatMap(({ id }) => {
    const item = financeDashboardCopy(id, personal) ?? system.find(item => item.id === id);
    return item ? [item] : [];
  });
  const operations = personal.filter(item => item.id.startsWith("report-operational-"))
    .sort((a, b) => a.id.localeCompare(b.id));
  const other = personal.filter(item => !finance.includes(item) && !operations.includes(item));
  const standalone = system.filter(item => !financeDashboards.some(report => report.id === item.id));
  return { standalone, finance, operations, other };
}
