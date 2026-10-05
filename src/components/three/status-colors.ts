"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { STATUS_COLORS } from "./types";

export const STATUS_COLORS_KEY = ["settings", "unit-status-colors"] as const;
const FALLBACK = "#adb5bd";

/** Unit status colours, customisable under Settings; falls back to the built-in defaults. */
export function useStatusColors() {
  const { data } = useQuery({
    queryKey: STATUS_COLORS_KEY,
    queryFn: () => api<Record<string, string>>("/api/settings/unit-status-colors"),
    staleTime: 5 * 60_000,
  });
  const colors = useMemo(() => ({ ...STATUS_COLORS, ...data }), [data]);
  const color = useCallback((status: string) => colors[status] ?? FALLBACK, [colors]);
  return { colors, color };
}
