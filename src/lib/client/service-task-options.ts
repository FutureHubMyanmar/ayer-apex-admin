"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export type StaffOption = { id: string; name: string; position?: string | null; department?: string | null };

export function useServiceTaskOptions(enabled = true) {
  return useQuery({
    queryKey: ["service-task-options"],
    queryFn: () => api<{
      staff: (StaffOption & { code: string; mobileEnabled: boolean })[];
      technicians: { id: string; name: string; specialty: string; mobileEnabled: boolean }[];
    }>("/api/service-tasks/options"),
    enabled,
  });
}
