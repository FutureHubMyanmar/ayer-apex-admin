"use client";

import { Select, SimpleGrid } from "@mantine/core";
import { useState } from "react";
import { ListFilterPanel } from "./list-filter-panel";
import { ListDateFields, useListDateRange } from "./list-date-range";

export function useListFilters<Row extends Record<string, unknown>>(
  rows: Row[], fields: Record<string, string>, onChange: () => void, resetSearch: () => void,
  dateValue?: (row: Row) => unknown,
  optionsByField?: Record<string, string[]>,
) {
  const [values, setValues] = useState<Record<string, string | null>>({});
  const dateRange = useListDateRange(onChange);
  const matches = (row: Row) =>
    dateRange.matches(dateValue ? dateValue(row) : row.date ?? row.timestamp ?? row.arrival ?? (row._raw as Record<string, unknown> | undefined)?.createdAt) &&
    Object.entries(values).every(([key, selected]) => !selected || String(row[key]) === selected);
  const panel = <ListFilterPanel onReset={() => { setValues({}); resetSearch(); dateRange.reset(); }}>
    <SimpleGrid cols={{ base: 1, sm: 3 }} data-list-fields={Object.keys(fields).length}>
      {Object.entries(fields).map(([key, label]) => {
        const options = Array.from(new Set(optionsByField?.[key] ?? rows.map(row => String(row[key] ?? "")).filter(Boolean)))
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        return <Select key={key} label={label} placeholder="All" searchable clearable data={options}
          value={values[key] ?? null} onChange={value => { setValues(current => ({ ...current, [key]: value })); onChange(); }} />;
      })}
      <ListDateFields range={dateRange} />
    </SimpleGrid>
  </ListFilterPanel>;
  return { matches, panel, active: dateRange.active || Object.values(values).some(Boolean),
    values, start: dateRange.startDate, end: dateRange.endDate };
}
