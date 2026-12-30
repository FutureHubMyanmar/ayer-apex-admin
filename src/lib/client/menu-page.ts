"use client";

import { useEffect } from "react";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { api } from "./api";
import { type ResourceRow, resourceInterval } from "./use-resource";

export type ListInput = {
  page: number;
  size?: number;
  search?: string;
  sort?: { key: string; direction: string } | null;
  start?: string;
  end?: string;
  filters?: Record<string, string | null | undefined>;
  tab?: string | null;
  phone?: string;
  requestId?: string | null;
  lang?: string;
  scope?: string | null;
};
type ListResult = { rows: ResourceRow[]; total: number; counts?: Record<string, number> };
type ListMetadata = { rows: ResourceRow[]; canReportServices?: boolean };

function request(resource: string, input: ListInput, metadata = false) {
  const query = new URLSearchParams();
  if (metadata) query.set("metadata", "1");
  else {
    query.set("page", String(input.page));
    if (input.size && input.size !== DEFAULT_PAGE_SIZE) query.set("size", String(input.size));
    if (input.search) query.set("q", input.search);
    if (input.start) query.set("start", input.start);
    if (input.end) query.set("end", input.end);
    if (input.sort) {
      query.set("sort", input.sort.key);
      query.set("direction", input.sort.direction);
    }
    if (input.phone) query.set("phone", input.phone);
    if (input.tab) query.set("tab", input.tab);
    for (const [key, value] of Object.entries(input.filters ?? {})) if (value) query.set("f." + key, value);
  }
  if (input.requestId) query.set("request", input.requestId);
  if (input.lang === "mm") query.set("lang", "my");
  if (input.scope) query.set("scope", input.scope);
  const url = "/api/menu-list/" + resource + "?" + query;
  return {
    queryKey: [resource, "list", url],
    queryFn: ({ signal }: { signal?: AbortSignal } = {}) => api<ListResult>(url, { signal }),
  };
}

export function menuQueries(resource: string, input: ListInput = { page: 1 }) {
  return { metadata: request(resource, input, true), page: request(resource, input) };
}

const empty: ResourceRow[] = [];

export function useMenuMetadata(resource: string, enabled = true) {
  const query = useQuery<ListMetadata>({
    ...request(resource, { page: 1 }, true), enabled, refetchInterval: resourceInterval(resource),
  });
  return { ...query, rows: query.data?.rows ?? empty };
}

export function useMenuPage(resource: string, input: ListInput, enabled = true) {
  const [search] = useDebouncedValue(input.search, 300);
  const query = useQuery({
    ...request(resource, { ...input, search }), enabled, refetchInterval: resourceInterval(resource),
  });
  async function exportRows() {
    const load = (page: number) => request(resource, { ...input, size: 100, page }).queryFn();
    const first = await load(1);
    const rows = [...first.rows];
    for (let page = 2; page <= Math.ceil(first.total / 100); page++) rows.push(...(await load(page)).rows);
    return rows;
  }
  return { ...query, rows: query.data?.rows ?? empty, total: query.data?.total ?? 0, exportRows };
}

export function useBookingPage(resource: string, input: ListInput, setPage: (page: number) => void) {
  const result = useMenuPage(resource, input);
  const total = result.data?.total;
  const size = input.size ?? DEFAULT_PAGE_SIZE;
  useEffect(() => {
    if (total === undefined) return;
    const lastPage = Math.max(1, Math.ceil(total / size));
    if (input.page > lastPage) setPage(lastPage);
  }, [input.page, total, size, setPage]);
  return result;
}
