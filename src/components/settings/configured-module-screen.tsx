"use client";

import { LineItemsEditor } from "@/components/crud/field-inputs";
import type { LineItem } from "@/lib/client/invoice-items";
import { TagsInput } from "@mantine/core";
import styles from "./module-layout.module.css";
import { ModuleCharts } from "./module-charts";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Group,
  MultiSelect,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
  Title,
} from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import type { ModuleDefinition, ModuleValues } from "@/lib/configured-modules";

type Row = {
  code?: string;
  id: string;
  version: number;
  state: string;
  values: ModuleValues;
  canEdit: boolean;
  canDelete?: boolean;
  actions: { key: string; label: string }[];
};
type Screen = Pick<ModuleDefinition, "name" | "initialState" | "charts" | "layout"> & {
  fields: (Pick<
    ModuleDefinition["fields"][number],
    "key" | "label" | "type" | "required" | "options"
  > & {
    writable: boolean;
    staffAssignee?: boolean;
    input?: string;
    relation?: string;
  })[];
  assignedNames?: Record<string,string>;
  assignees?: {value:string;label:string}[];
  canView: boolean;
  canCreate: boolean;
  canExport: boolean;
  rows: Row[];
};

function arrayValue<T>(raw: string | number | undefined): T[] {
  if (!raw) return [];
  try {
    const items: unknown = JSON.parse(String(raw));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

function RelationInput({
  resource,
  multiple,
  label,
  required,
  value,
  onChange,
}: {
  resource: string;
  multiple?: boolean;
  label: string;
  required: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const options = useQuery({
    queryKey: ["relation-options", resource],
    queryFn: () =>
      api<{ value: string; label: string }[]>(
        "/api/resources/" + encodeURIComponent(resource) + "?options=1",
      ),
  });
  if (multiple) return (
    <MultiSelect searchable label={label} required={required} data={options.data ?? []}
      error={options.error?.message} value={arrayValue<string>(value)}
      onChange={(items) => onChange(JSON.stringify(items))} />
  );
  return (
    <Select
      searchable
      clearable
      required={required}
      label={label}
      value={value || null}
      data={options.data ?? []}
      error={options.error?.message}
      onChange={(v) => onChange(v ?? "")}
    />
  );
}

function matches(row: Row, filter: string) {
  return [row.code ?? "", ...Object.values(row.values), row.state].some((v) =>
    String(v).toLowerCase().includes(filter.toLowerCase()),
  );
}
export function ModuleScreen({ id }: { id: string }) {
  const cache = useQueryClient();
  const native = id.startsWith("builtin:");
  const path = "/api/modules/" + encodeURIComponent(id);
  const query = useQuery({
    queryKey: ["configured-module", id],
    queryFn: () => api<Screen>(path),
  });
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [values, setValues] = useState<ModuleValues>({});
  const [filter, setFilter] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [sort, setSort] = useState("");
  const [descending, setDescending] = useState(false);
  const pref = useQuery({
    queryKey: ["my-module-view", id],
    enabled: query.data?.canView === true,
    queryFn: () =>
      api<{
        filter: string;
        columns: string[];
        sort: string;
        descending: boolean;
      } | null>(path + "/my-view"),
  });
  useEffect(() => {
    if (pref.data) {
      setFilter(pref.data.filter);
      setColumns(pref.data.columns);
      setSort(pref.data.sort);
      setDescending(pref.data.descending);
    }
  }, [pref.data]);
  const saveView = useMutation({
    mutationFn: () =>
      api(path + "/my-view", {
        method: "PUT",
        json: { filter, columns, sort, descending },
      }),
  });
  function selectedFields(screen: Screen) {
    return screen.fields.filter(
      (f) => !columns.length || columns.includes(f.key),
    );
  }
  function visibleRows(screen: Screen) {
    const rows = screen.rows.filter((r) => matches(r, filter));
    if (sort)
      rows.sort((a, b) => {
        const left = a.values[sort] ?? "",
          right = b.values[sort] ?? "";
        const comparison =
          typeof left === "number" && typeof right === "number"
            ? left - right
            : String(left).localeCompare(String(right), undefined, {
                numeric: true,
              });
        return descending ? -comparison : comparison;
      });
    return rows;
  }
  const download = useMutation({
    mutationFn: async (format: "xlsx" | "pdf") => {
      const screen = await api<Screen>(path + "?export=1");
      const data = {
        title: screen.name,
        headers: [...(native ? ["Code"] : []), ...selectedFields(screen).map((f) => f.label), "State"],
        rows: visibleRows(screen).map((r) => [
          ...(native ? [r.code ?? ""] : []),
          ...selectedFields(screen).map((f) => r.values[f.key] ?? ""),
          r.state,
        ]),
      };
      const bytes =
        format === "xlsx"
          ? await (await import("@/lib/client/list-export")).workbook(data)
          : await (await import("@/lib/client/list-pdf")).listPdf(data);
      const { exportFilename } = await import("@/lib/client/export-brand");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)]));
      link.download = exportFilename(screen.name + "." + format);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    },
  });
  const save = useMutation({
    mutationFn: (payload: unknown) =>
      api(path, { method: "POST", json: payload }),
    onSuccess: async () => {
      setEditing(null);
      await cache.invalidateQueries({ queryKey: ["configured-module", id] });
    },
  });
  if (query.isError) return <Alert color="red">{query.error.message}</Alert>;
  if (!query.data) return <Text>Loading records…</Text>;
  const screen = query.data;
  const { name, fields, rows, canCreate } = query.data;
  function start(row: Row | "new") {
    setEditing(row);
    setValues(
      row === "new"
        ? {}
        : Object.fromEntries(
            fields
              .filter((f) => f.writable && Object.hasOwn(row.values, f.key))
              .map((f) => [f.key, row.values[f.key]]),
          ),
    );
    save.reset();
  }
  function set(key: string, value: string, numeric: boolean) {
    const next = { ...values };
    if (value === "") delete next[key];
    else next[key] = numeric ? Number(value) : value;
    setValues(next);
  }
  return (
    <Stack p="md">
      <Title>{name}</Title>
      <div className={styles.filterRow}>
        <TextInput
          label="Filter records"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {canCreate && <Button onClick={() => start("new")}>New record</Button>}
      </div>
      {query.data.canView && (
        <div className={styles.viewRow}>
          <MultiSelect
            label="Visible columns"
            placeholder="All columns"
            data={fields.map((f) => ({ value: f.key, label: f.label }))}
            value={columns}
            onChange={setColumns}
          />
          <Select
            label="Sort by"
            placeholder="Newest first"
            clearable
            data={fields.map((f) => ({ value: f.key, label: f.label }))}
            value={sort || null}
            onChange={(v) => setSort(v ?? "")}
          />
          <Checkbox className={styles.sortDirection}
            label="Descending"
            checked={descending}
            onChange={(e) => setDescending(e.target.checked)}
          />
          <Button
            variant="default"
            loading={saveView.isPending}
            disabled={pref.isLoading}
            onClick={() => saveView.mutate()}
          >
            Save my view
          </Button>
          {saveView.isSuccess && <Text size="sm">View saved</Text>}
          {saveView.isError && <Text c="red">{saveView.error.message}</Text>}
        </div>
      )}
      {query.data.canExport && (
        <Group>
          {(["xlsx", "pdf"] as const).map((format) => (
            <Button
              key={format}
              variant="light"
              disabled={download.isPending}
              onClick={() => download.mutate(format)}
            >
              Export {format.toUpperCase()}
            </Button>
          ))}
        </Group>
      )}
      {download.isError && <Alert color="red">{download.error.message}</Alert>}
      {editing && (
        <Paper p="md" withBorder>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(
                editing === "new"
                  ? { operation: "create", values }
                  : {
                      operation: "edit",
                      id: editing.id,
                      version: editing.version,
                      values,
                    },
              );
            }}
          >
            <Stack>
              {fields
                .filter((f) => f.writable)
                .map((f) =>
                  f.staffAssignee ? (
                    <Select key={f.key} label={f.label} required={f.required} clearable={!f.required} searchable
                      placeholder="Select staff in your department" nothingFoundMessage="No eligible staff"
                      value={String(values[f.key] ?? "") || null} data={screen.assignees ?? []}
                      onChange={v=>set(f.key,v ?? "",false)} />
                  ) : id === "builtin:invoices" && f.key === "items" ? (
                    <LineItemsEditor key={f.key} label={f.label}
                      value={arrayValue<LineItem>(values[f.key])}
                      onChange={(items) => set(f.key, JSON.stringify(items), false)} />
                  ) : id === "builtin:maintenance-requests" && f.key === "categories" ? (
                    <TagsInput key={f.key} label={f.label} value={arrayValue<string>(values[f.key])}
                      onChange={(items) => set(f.key, JSON.stringify(items), false)} />
                  ) : id === "builtin:work-orders" && f.key === "staff-ids" ? (
                    <RelationInput key={f.key} multiple resource="staff" label={f.label} required={f.required}
                      value={String(values[f.key] ?? "")} onChange={(v) => set(f.key, v, false)} />
                  ) : f.relation ? (
                    <RelationInput
                      key={f.key}
                      resource={f.relation}
                      label={f.label}
                      required={f.required}
                      value={String(values[f.key] ?? "")}
                      onChange={(v) => set(f.key, v, false)}
                    />
                  ) : f.input === "textarea" ? (
                    <Textarea
                      key={f.key}
                      label={f.label}
                      required={f.required}
                      value={values[f.key] ?? ""}
                      onChange={(e) => set(f.key, e.target.value, false)}
                    />
                  ) : f.type === "select" ? (
                    <Select
                      key={f.key}
                      label={f.label}
                      required={f.required}
                      data={f.options}
                      value={String(values[f.key] ?? "") || null}
                      onChange={(v) => set(f.key, v ?? "", false)}
                    />
                  ) : (
                    <TextInput
                      key={f.key}
                      type={
                        f.input === "datetime"
                          ? "datetime-local"
                          : f.input === "time"
                            ? "time"
                            : f.type
                      }
                      step={f.type === "number" ? "any" : undefined}
                      required={f.required}
                      label={f.label}
                      value={values[f.key] ?? ""}
                      onChange={(e) =>
                        set(f.key, e.target.value, f.type === "number")
                      }
                    />
                  ),
                )}
              <Group>
                <Button type="submit" loading={save.isPending}>
                  Save record
                </Button>
                <Button variant="default" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </Group>
            </Stack>
          </form>
        </Paper>
      )}
      {save.isError && <Alert color="red">{save.error.message}</Alert>}
      {screen.canView && !!screen.charts?.length && <ModuleCharts layout={screen.layout} charts={screen.charts} rows={visibleRows(screen)} />}
      <Table.ScrollContainer minWidth={560}>
        <Table>
          <Table.Thead>
            <Table.Tr>
              {native && <Table.Th>Code</Table.Th>}
              {selectedFields(screen).map((f) => (
                <Table.Th key={f.key}>{f.label}</Table.Th>
              ))}
              <Table.Th>State</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {visibleRows(screen).map((r) => (
              <Table.Tr key={r.id}>
                {native && <Table.Td>{r.code}</Table.Td>}
                {selectedFields(screen).map((f) => (
                  <Table.Td key={f.key}>{f.staffAssignee ? screen.assignedNames?.[String(r.values[f.key])] ?? "Unassigned" : r.values[f.key]}</Table.Td>
                ))}
                <Table.Td>{r.state}</Table.Td>
                <Table.Td>
                  <Group>
                    {r.canEdit && (
                      <Button
                        size="xs"
                        variant="light"
                        onClick={() => start(r)}
                      >
                        Edit
                      </Button>
                    )}
                    {r.canDelete && (
                      <Button
                        size="xs"
                        variant="light"
                        color="red"
                        disabled={save.isPending}
                        onClick={() => {
                          if (window.confirm("Delete this record?"))
                            save.mutate({
                              operation: "delete",
                              id: r.id,
                              version: r.version,
                            });
                        }}
                      >
                        Delete
                      </Button>
                    )}
                    {r.actions.map((a) => (
                      <Button
                        key={a.key}
                        size="xs"
                        disabled={save.isPending}
                        onClick={() =>
                          save.mutate({
                            operation: "transition",
                            id: r.id,
                            version: r.version,
                            action: a.key,
                          })
                        }
                      >
                        {a.label}
                      </Button>
                    ))}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {!rows.length && <Text>No visible records.</Text>}
    </Stack>
  );
}
