"use client";

import { TagsInput } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import type { CustomColumn } from "@/lib/custom-columns";

export const columnEndpoint = "/api/master-setting/custom-columns";
export function useColumnCatalog() {
  return useQuery({ queryKey: ["custom-columns"], staleTime: 0, queryFn: () => api<CustomColumn[]>(columnEndpoint) });
}

export function CustomColumnPicker({ value, onChange }: { value: string[]; onChange: (values: string[]) => void }) {
  const catalog = useColumnCatalog();
  return <TagsInput label="Custom fields" description="Choose a column, or type a new name and press Enter. Saving adds new names to Custom Columns as text fields."
    data={catalog.data?.map(column => column.name) ?? []} maxTags={40} clearable
    error={catalog.error?.message} value={value} onChange={onChange} />;
}
