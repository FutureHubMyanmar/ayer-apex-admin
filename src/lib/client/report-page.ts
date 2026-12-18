import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { api } from "./api";

export function reportQuery(type: string, params = "page=1") {
  return {
    queryKey: ["report", type, params],
    queryFn: () => api<{ rows: Record<string, any>[]; total: number }>("/api/reports/" + type + "?" + params),
  };
}

export function useReportPage(type: string, page: number, search: string, dates: { from: string; to: string },
  sort: { key: string; direction: string } | null) {
  const [term] = useDebouncedValue(search, 300);
  const params = new URLSearchParams({ page: String(page) });
  if (term) params.set("q", term);
  if (dates.from) params.set("from", dates.from);
  if (dates.to) params.set("to", dates.to);
  if (sort) {
    params.set("sort", sort.key);
    params.set("direction", sort.direction);
  }
  const query = useQuery(reportQuery(type, params.toString()));
  return { rows: query.data?.rows ?? [], total: query.data?.total ?? 0 };
}
