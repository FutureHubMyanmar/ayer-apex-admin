"use client";

import { useState } from "react";
import { ActionIcon, Button, FileInput, Grid, Group, NumberInput, Stack, Text, TextInput, Anchor } from "@mantine/core";
import { IconPlus, IconTrash, IconUpload } from "@tabler/icons-react";
import { Select } from "@mantine/core";
import { useResourceList, useResourceOptions } from "@/lib/client/use-resource";
import { api } from "@/lib/client/api";
import { staffAssignmentOptions } from "@/lib/client/staff-assignment";

export type LineItem = { description: string; quantity: number | string; unitPrice: number | string };
export const emptyLineItem: LineItem = { description: "", quantity: "", unitPrice: "" };

export function withLineItemDefaults(item: LineItem): LineItem {
  return {
    ...item,
    quantity: item.quantity === "" ? 1 : item.quantity,
    unitPrice: item.unitPrice === "" ? 0 : item.unitPrice,
  };
}

export function RelationSelect({ resource, ...props }: { resource: string } & Omit<React.ComponentProps<typeof Select>, "data">) {
  const options = useResourceOptions(resource);
  const displayedOptions = resource === "staff-types"
    ? options.map(option => /^security\s+(guard|gurad)$/i.test(option.label.trim()) ? { ...option, label: "Security" } : option)
    : options;
  return <Select data={displayedOptions} searchable clearable nothingFoundMessage="No records" {...props} />;
}

export function StaffAssignmentSelect(props: Omit<React.ComponentProps<typeof Select>, "data">) {
  const { rows, isLoading, isError } = useResourceList("staff");
  return (
    <Select
      searchable
      clearable
      nothingFoundMessage="No matching staff"
      {...props}
      data={staffAssignmentOptions(rows)}
      disabled={props.disabled || isLoading || isError}
      placeholder={isLoading ? "Loading staff..." : props.placeholder ?? "Select staff"}
      error={props.error ?? (isError ? "Could not load staff. Reopen this form to try again." : undefined)}
      description={<>Only Active staff with mobile access can be assigned. Set a Mobile Password in the <Anchor href="/dashboard/staff/list" target="_blank" rel="noopener noreferrer" size="xs">Staff List</Anchor>, or leave unassigned.</>}
    />
  );
}

export function LineItemsEditor({
  value,
  onChange,
  error,
}: {
  value: LineItem[];
  onChange: (v: LineItem[]) => void;
  error?: React.ReactNode;
}) {
  const items = value ?? [];
  const set = (i: number, patch: Partial<LineItem>) => onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const total = items.reduce((sum, item) => {
    const { quantity, unitPrice } = withLineItemDefaults(item);
    return sum + Number(quantity) * Number(unitPrice);
  }, 0);

  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>Line Items</Text>
      {items.map((it, i) => (
        <Grid key={i} gutter="xs" align="center">
          <Grid.Col span={{ base: 12, xs: 5 }}><TextInput aria-label={`Item ${i + 1} description`} placeholder="Description" value={it.description} onChange={(e) => set(i, { description: e.currentTarget.value })} /></Grid.Col>
          <Grid.Col span={{ base: 4, xs: 2 }}><NumberInput aria-label={`Item ${i + 1} quantity`} placeholder="Qty" min={1} value={it.quantity} onChange={(v) => set(i, { quantity: v })} /></Grid.Col>
          <Grid.Col span={{ base: 6, xs: 4 }}><NumberInput aria-label={`Item ${i + 1} price`} placeholder="Price" min={0} decimalScale={2} thousandSeparator="," value={it.unitPrice} onChange={(v) => set(i, { unitPrice: v })} /></Grid.Col>
          <Grid.Col span={{ base: 2, xs: 1 }}><ActionIcon variant="subtle" color="red" onClick={() => onChange(items.filter((_, idx) => idx !== i))} aria-label={`Remove item ${i + 1}`}><IconTrash size={16} /></ActionIcon></Grid.Col>
        </Grid>
      ))}
      <Group justify="space-between">
        <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} onClick={() => onChange([...items, { ...emptyLineItem }])}>
          Add item
        </Button>
        <Text size="sm" fw={700}>Total: {total.toLocaleString("en-US", { minimumFractionDigits: 2 })}</Text>
      </Group>
      {error && <Text size="xs" c="red">{error}</Text>}
    </Stack>
  );
}

/** Uploads the chosen file immediately and stores the returned file id in the form. */
export function FileUploadField({
  label,
  value,
  onChange,
  currentName,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  currentName?: string | null;
  error?: React.ReactNode;
}) {
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState<string | null>(currentName ?? null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const upload = async (file: File | null) => {
    setUploadError(null);
    if (!file) {
      onChange(null);
      setName(null);
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await api<{ id: string; name: string }>("/api/files", { method: "POST", body });
      onChange(res.id);
      setName(res.name);
    } catch (e: any) {
      setUploadError(e.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Stack gap={4}>
      <FileInput label={label} placeholder={uploading ? "Uploading..." : "Choose file (max 200 MB)"} leftSection={<IconUpload size={16} />} onChange={upload} disabled={uploading} clearable error={uploadError ?? error} />
      {value && name && (
        <Text size="xs" c="dimmed">
          Attached: <Anchor href={`/api/files/${value}`} target="_blank" size="xs">{name}</Anchor>
        </Text>
      )}
    </Stack>
  );
}
