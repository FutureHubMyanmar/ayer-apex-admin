"use client";

import { useEffect, useState } from "react";
import { ActionIcon, Button, FileInput, Grid, Group, NumberInput, Stack, Text, TextInput, Anchor } from "@mantine/core";
import { IconPlus, IconTrash, IconUpload } from "@tabler/icons-react";
import { Select } from "@mantine/core";
import { useResourceList, useResourceOptions } from "@/lib/client/use-resource";
import { api } from "@/lib/client/api";
import { staffAssignmentOptions } from "@/lib/client/staff-assignment";
import { useServiceTaskOptions } from "@/lib/client/service-task-options";

import { emptyLineItem, feeChoices, invoiceLines, selectFee, type LineItem } from "@/lib/client/invoice-items";
import { chargeName } from "@/lib/invoice-charge";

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

export function TechnicianMobileAccountSelect(props: Omit<React.ComponentProps<typeof Select>, "data">) {
  const options = useServiceTaskOptions();
  const accounts = (options.data?.staff ?? []).filter(person => person.mobileEnabled)
    .map(person => ({ value: person.id, label: `${person.name} (${person.code})` }));
  if (props.value && !accounts.some(account => account.value === props.value)) {
    accounts.push({ value: props.value, label: "Current linked account" });
  }
  return (
    <Select {...props} data={accounts} searchable clearable
      disabled={props.disabled || options.isLoading || options.isError}
      error={props.error ?? (options.isError ? "Could not load mobile accounts" : undefined)}
      description="Select the staff account this technician uses to sign in to the Servicer app."
    />
  );
}

export function LineItemsEditor({
  label = "Line Items",
  value,
  monthlyFee,
  notice,
  blockedCharges,
  retry,
  restore,
  onChange,
  error,
}: {
  label?: string;
  value: LineItem[];
  monthlyFee?: number;
  notice?: string;
  blockedCharges?: string[];
  retry?: () => void;
  restore?: () => void;
  onChange: (v: LineItem[]) => void;
  error?: React.ReactNode;
}) {
  const items = value ?? [];
  const utilities = useResourceList("utility-bill-types");
  const choices = feeChoices(utilities.rows.map(({ name, status, _raw }) => ({ name, status, rate: _raw.rate, unit: _raw.unit })));
  const set = (i: number, patch: Partial<LineItem>) => onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const lines = invoiceLines(items, monthlyFee);
  const total = lines.reduce((sum, item) => sum + item.quantity * Number(item.unitPrice), 0);

  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>{label}</Text>
      {notice && <Group gap="xs">
        <Text size="sm" c={retry ? "red" : "dimmed"}>{notice}</Text>
        {retry && <Button size="compact-xs" variant="light" onClick={retry}>Retry</Button>}
        {restore && <Button size="compact-xs" variant="light" onClick={restore}>Restore bills</Button>}
      </Group>}
      {utilities.isError && <Text size="xs" c="red">Utility rates unavailable. Use Other to enter a bill manually.</Text>}
      {items.map((it, i) => {
        if (it.sourceKey) return (
          <Group key={it.sourceKey} wrap="nowrap" gap="sm" py="xs" px="sm" bg="var(--mantine-color-default-hover)" style={{ borderRadius: 8 }}>
            <Text size="sm" style={{ flex: 1 }}>{it.description}</Text>
            <Text size="sm" fw={600}>{Number(it.unitPrice).toLocaleString("en-US", { minimumFractionDigits: 2 })}</Text>
            <ActionIcon variant="subtle" color="red" onClick={() => onChange(items.filter(item => item !== it))} aria-label={`Remove ${it.description}`}><IconTrash size={16} /></ActionIcon>
          </Group>
        );
        const custom = it.custom || (!!it.description && !choices.some(c => c.value === it.description && c.value !== "other"));
        const taken = new Set(blockedCharges);
        items.forEach((item, index) => {
          if (index !== i) taken.add(chargeName(item.description));
        });
        const duplicate = !!it.description && taken.has(chargeName(it.description));
        return (
          <Grid key={i} gutter="xs" align="flex-start">
            <Grid.Col span={{ base: 12, xs: 5 }}>
              <Stack gap="xs">
                <Select
                  label="Fee or bill" aria-label={`Item ${i + 1} fee type`}
                  placeholder="Select fee or bill"
                  searchable
                  allowDeselect={false}
                  data={choices.filter(c => c.value === "other" || !taken.has(chargeName(c.value)))}
                  error={duplicate ? "Already included. Remove this item or choose another charge." : undefined}
                  value={custom ? "other" : it.description || null}
                  onChange={(value) => {
                    const choice = choices.find(c => c.value === value);
                    if (choice) set(i, selectFee(choice));
                  }}
                />
                {custom && <TextInput aria-label={`Item ${i + 1} description`} placeholder="Description" value={it.description} onChange={(e) => set(i, { custom: true, description: e.currentTarget.value })} />}
              </Stack>
            </Grid.Col>
            <Grid.Col span={{ base: 4, xs: 2 }}><NumberInput label="Qty" aria-label={`Item ${i + 1} quantity`} placeholder="Qty" min={1} allowDecimal={false} value={it.quantity} onChange={(v) => set(i, { quantity: v })} /></Grid.Col>
            <Grid.Col span={{ base: 6, xs: 4 }}><NumberInput label="Unit price" aria-label={`Item ${i + 1} price`} placeholder="Unit price" min={0} decimalScale={2} thousandSeparator="," value={lines[i].unitPrice} onChange={(v) => set(i, { unitPrice: v, useMonthlyFee: false })} /></Grid.Col>
            <Grid.Col span={{ base: 2, xs: 1 }}><ActionIcon mt={28} variant="subtle" color="red" onClick={() => onChange(items.filter((_, idx) => idx !== i))} aria-label={`Remove item ${i + 1}`}><IconTrash size={16} /></ActionIcon></Grid.Col>
          </Grid>
        );
      })}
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
  withAsterisk,
  value,
  onChange,
  currentName,
  error,
}: {
  label: string;
  withAsterisk?: boolean;
  value: string | null;
  onChange: (id: string | null) => void;
  currentName?: string | null;
  error?: React.ReactNode;
}) {
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState<string | null>(currentName ?? null);
  const [localPreview, setLocalPreview] = useState("");
  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview); }, [localPreview]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const upload = async (file: File | null) => {
    setUploadError(null);
    if (!file) {
      onChange(null);
      setName(null);
      setLocalPreview("");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await api<{ id: string; name: string }>("/api/files", { method: "POST", body });
      onChange(res.id);
      setName(res.name);
      setLocalPreview(URL.createObjectURL(file));
    } catch (e: any) {
      setUploadError(e.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Stack gap={4}>
      <FileInput label={label} withAsterisk={withAsterisk} aria-required={withAsterisk} placeholder={uploading ? "Uploading..." : "Choose file (max 200 MB)"} leftSection={<IconUpload size={16} />} onChange={upload} disabled={uploading} clearable error={uploadError ?? error} />
      {value && name && (
        <Text size="xs" c="dimmed">
          Attached: <Anchor href={localPreview || `/api/files/${value}`} download={localPreview ? name : undefined} target="_blank" size="xs">{name}</Anchor>
        </Text>
      )}
    </Stack>
  );
}
