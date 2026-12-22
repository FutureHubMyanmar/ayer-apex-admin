import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useRef } from "react";
import { notifications } from "@mantine/notifications";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { api } from "./api";
import type { ResourceRow } from "./use-resource";

type Page = { rows: ResourceRow[]; total: number };
type Metadata = { total: number; counts: Record<string, number>; options: Record<string, string[]> };

export const unitDirectoryQuery = {
  queryKey: ["units", "list", "directory"],
  queryFn: () => api<ResourceRow[]>("/api/property-list/units?directory=1"),
};

export function propertyQueries(resource: string, params = `page=1&size=${DEFAULT_PAGE_SIZE}`) {
  const url = "/api/property-list/" + resource;
  return {
    metadata: { queryKey: [resource, "list", "metadata"], queryFn: () => api<Metadata>(url + "?metadata=1") },
    page: { queryKey: [resource, "list", "page", params], queryFn: () => api<Page>(url + "?" + params) },
  };
}

export function usePropertyPage(resource: string, page: number, search: string,
  sort: { key: string; direction: string } | null, dates: { startDate: string; endDate: string },
  filters: Record<string, string | null>, pageSize: number) {
  // Edit modals require the complete original record, including model and form fields.
  const pendingEdit = useRef(0);
  async function edit(row: ResourceRow, open: (record: ResourceRow) => void) {
    const request = ++pendingEdit.current;
    try {
      const record = await api<ResourceRow>("/api/resources/" + resource + "/" + encodeURIComponent(row.id));
      if (pendingEdit.current === request) open(record);
    } catch (error) {
      if (pendingEdit.current === request) notifications.show({
        color: "red", message: error instanceof Error ? error.message : "Could not load record",
      });
    }
  }
  const [debounced] = useDebouncedValue(search, 300);
  function params(n: number, term: string, size?: number) {
    const query = new URLSearchParams({ page: String(n) });
    if (size) query.set("size", String(size));
    const values = { ...filters, q: term.trim(), sort: sort?.key, dir: sort?.direction, start: dates.startDate, end: dates.endDate };
    for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
    return query.toString();
  }
  const queries = propertyQueries(resource, params(page, debounced, pageSize));
  const meta = useQuery(queries.metadata);
  const list = useQuery(queries.page);
  async function exportRows() {
    const load = (n: number) => propertyQueries(resource, params(n, search, 100)).page.queryFn();
    const first = await load(1);
    const rows = [...first.rows];
    for (let n = 2; n <= Math.ceil(first.total / 100); n++) rows.push(...(await load(n)).rows);
    return rows;
  }
  return {
    rows: list.data?.rows ?? [], total: list.data?.total ?? 0, exportRows, edit,
    options: meta.data?.options ?? {}, stats: meta.data,
    isLoading: meta.isLoading || list.isLoading || search !== debounced, error: meta.error || list.error,
  };
}
