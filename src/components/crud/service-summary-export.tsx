"use client";

import { Alert, Button, Checkbox, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconFileTypeXls } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { api } from "@/lib/client/api";
import { exportFilename, exportLogo } from "@/lib/client/export-brand";
import type { ListSource } from "@/lib/client/list-export";
import { appDayjs } from "@/lib/date-time";
import type { summaryOptions } from "@/lib/server/service-summary";

const endpoint = "/api/reports/service-requests/export";
type Options = Awaited<ReturnType<typeof summaryOptions>>;
const choices = (all: string, items: Options["towers"] = []) =>
  [{ value: "", label: all }, ...items.map(item => ({ value: item.id, label: item.name }))];

export default function ServiceSummaryExport({ initial, onClose }: {
  initial: NonNullable<ListSource["serviceSummary"]>; onClose: () => void;
}) {
  const options = useQuery({
    queryKey: ["service-summary-options"], queryFn: () => api<Options>(endpoint + "?options=1"), retry: false,
  });
  const months = initial.months ?? [];
  const [useSelection, setUseSelection] = useState(months.length > 0);
  const [from, setFrom] = useState(initial.from || appDayjs(initial.to || undefined).startOf("month").format("YYYY-MM-DD"));
  const [to, setTo] = useState(initial.to || appDayjs().format("YYYY-MM-DD"));
  const [tower, setTower] = useState(initial.tower ?? "");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("Completed / Billed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const start = useSelection && !from.startsWith(months[0]) ? months[0] + "-01" : from;
  const last = months[months.length - 1];
  const end = useSelection && !to.startsWith(last) ? appDayjs(last + "-01").endOf("month").format("YYYY-MM-DD") : to;
  const invalid = !start || !end || start > end;

  async function download() {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ date_from: start, date_to: end, tower_id: tower, service_type_id: type, status });
      if (useSelection) params.set("months", months.join(","));
      const response = await fetch(endpoint + "?" + params);
      if (!response.ok) throw new Error((await response.json()).error || "Export failed.");
      if (!response.headers.get("content-type")?.includes("spreadsheetml")) throw new Error("Sign in again to export this report.");
      const link = document.createElement("a");
      let file = await response.blob();
      const logo = await exportLogo();
      if (logo) {
        const { Workbook } = await import("exceljs");
        const book = new Workbook();
        await book.xlsx.load(await file.arrayBuffer());
        const logoId = book.addImage({ base64: logo, extension: "jpeg" });
        for (const sheet of book.worksheets) {
          sheet.addImage(logoId, { tl: { col: 6, row: 0 }, ext: { width: 54, height: 36 } });
        }
        file = new Blob([new Uint8Array(await book.xlsx.writeBuffer())], { type: file.type });
      }
      link.href = URL.createObjectURL(file);
      link.download = exportFilename(`service-requests-${start}-to-${end}.xlsx`);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to download the report.");
      setBusy(false);
    }
  }

  return <AdminModal opened onClose={onClose} closeDisabled={busy} size="lg" title="Service request monthly summary">
    <Stack gap="md" p="lg">
      <Text size="sm" c="dimmed">One Excel sheet per month, grouped by tower and service type. Includes all requests matching these filters, using recorded request costs.</Text>
      {months.length > 0 && <Checkbox checked={useSelection} disabled={busy} onChange={event => setUseSelection(event.currentTarget.checked)}
        label={"Only selected months · " + months.join(", ")} />}
      <SimpleGrid cols={{ base: 1, xs: 2 }}>
        <TextInput label="From date" type="date" value={start} disabled={busy || useSelection} onChange={e => setFrom(e.currentTarget.value)} />
        <TextInput label="To date" type="date" value={end} disabled={busy || useSelection} onChange={e => setTo(e.currentTarget.value)}
          error={invalid ? "Choose a valid date range." : undefined} />
        <Select label="Tower" searchable allowDeselect={false} data={choices("All towers", options.data?.towers)}
          value={tower} onChange={value => setTower(value ?? "")} disabled={!options.data || busy} />
        <Select label="Service type" searchable allowDeselect={false} data={choices("All service types", options.data?.serviceTypes)}
          value={type} onChange={value => setType(value ?? "")} disabled={!options.data || busy} />
      </SimpleGrid>
      <Select label="Request status" allowDeselect={false} data={options.data?.statuses ?? [status]}
        value={status} onChange={value => value && setStatus(value)} disabled={!options.data || busy} />
      {options.isError && <Alert color="red">Could not load filters. <Button size="compact-xs" variant="subtle" onClick={() => options.refetch()}>Retry</Button></Alert>}
      {error && <Alert color="red">{error}</Alert>}
    </Stack>
    <AdminModalFooter>
      <Button variant="default" disabled={busy} onClick={onClose}>Cancel</Button>
      <Button color="#21833a" leftSection={<IconFileTypeXls size={18} />} disabled={invalid || !options.data}
        loading={busy} onClick={download}>Download Excel</Button>
    </AdminModalFooter>
  </AdminModal>;
}
