type Item = { id: string; name: string };

export const financeDashboards = [
  { id: "system-finance", key: "financial-1-type" },
  { id: "system-finance-monthly", key: "financial-2-monthly" },
  { id: "system-finance-aging", key: "financial-3-aging" },
  { id: "system-finance-tower", key: "financial-4-tower" },
] as const;
export const operationalDashboards = [
  { id: "system-operational-occupancy", key: "operational-1-occupancy" },
  { id: "system-operational-maintenance", key: "operational-2-maintenance" },
  { id: "system-operational-visitors", key: "operational-3-visitors" },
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
  const operations = operationalDashboards.flatMap(({ id, key }) => {
    const item = personal.find(candidate => candidate.id.startsWith("report-" + key + "-")) ?? system.find(candidate => candidate.id === id);
    return item ? [item] : [];
  });
  const other = personal.filter(item => !finance.includes(item) && !operations.includes(item));
  const standalone = system.filter(item => !financeDashboards.some(report => report.id === item.id) &&
    !operationalDashboards.some(report => report.id === item.id));
  return { standalone, finance, operations, other };
}
