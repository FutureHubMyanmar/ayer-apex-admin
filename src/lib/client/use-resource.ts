"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import { api } from "./api";

/** A serialized row as returned by /api/resources/[resource] */
export type ResourceRow = Record<string, any> & { id: string; code?: string; _raw: Record<string, any> };
export type Option = { value: string; label: string };

const base = (resource: string) => `/api/resources/${resource}`;
const LIVE_RESOURCES = new Set([
  "payments",
  "invoices",
  "maintenance-fees", "late-fees", "parking-fees",
  "utility-bills", "internet-bills", "entertainment-bills",
  "maintenance-requests",
  "work-orders",
  "amenities",
  "gym-bookings",
  "pool-bookings",
  "meeting-bookings",
  "bbq-bookings",
  "event-bookings",
  "deliveries",
]);
export const resourceInterval = (resource: string) => LIVE_RESOURCES.has(resource) ? 5000 : false;
const qs = (params?: Record<string, string | undefined>) => {
  const entries = Object.entries(params ?? {}).filter(([, v]) => v != null && v !== "") as [string, string][];
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};

export function resourceListQuery(resource: string, params?: Record<string, string | undefined>) {
  return {
    queryKey: [resource, "list", params ?? {}],
    queryFn: () => api<ResourceRow[]>(`${base(resource)}${qs(params)}`),
  };
}

export function useResourceList(resource: string, params?: Record<string, string | undefined>, enabled = true) {
  const query = useQuery({
    ...resourceListQuery(resource, params),
    enabled,
    refetchInterval: resourceInterval(resource),
  });
  return { ...query, rows: query.data ?? [] };
}

export function useResourceItem(resource: string, id?: string) {
  return useQuery({
    queryKey: [resource, "item", id],
    queryFn: () => api<ResourceRow>(`${base(resource)}/${id}`),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = resource === "visitor-passes" ? query.state.data?.doorQr?.status : undefined;
      if (status === "pending" && query.state.dataUpdateCount < 12) return 500;
      if (LIVE_RESOURCES.has(resource)) return 5000;
      return status === "pending" || status === "ready" ? 5000 : false;
    },
  });
}

export function useResourceOptions(resource: string, enabled = true) {
  const query = useQuery({
    queryKey: [resource, "options"],
    queryFn: () => api<Option[]>(`${base(resource)}?options=1`),
    enabled,
    staleTime: 60_000,
  });
  return query.data ?? [];
}

export function useResourceMutations(resource: string) {
  const qc = useQueryClient();
  // Invalidate everything: derived values (counts, occupancy, invoice status) span resources
  const onSuccess = () => qc.invalidateQueries();
  const onError = (err: Error) => notifications.show({ color: "red", title: "Error", message: err.message });

  const create = useMutation({
    mutationFn: (values: Record<string, unknown>) => api<ResourceRow>(base(resource), { method: "POST", json: values }),
    onSuccess,
  });
  const update = useMutation({
    mutationFn: ({ id, values }: { id: string; values: Record<string, unknown> }) =>
      api<ResourceRow>(`${base(resource)}/${id}`, { method: "PATCH", json: values }),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`${base(resource)}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      onSuccess();
      notifications.show({ color: "green", title: "Deleted", message: "The record was deleted." });
    },
    onError,
  });
  return { create, update, remove };
}
