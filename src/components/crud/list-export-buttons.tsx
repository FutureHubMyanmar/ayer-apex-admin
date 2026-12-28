"use client";

import { usePathname } from "next/navigation";
import { pageResource } from "@/lib/page-actions";
import { api } from "@/lib/client/api";
import { usePageActions } from "@/components/dashboard/page-action-scope";
import { Button, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconFileTypePdf, IconFileTypeXls } from "@tabler/icons-react";
import { useState } from "react";
import dynamic from "next/dynamic";
import styles from "./list-export-buttons.module.css";
import type { ListSource } from "@/lib/client/list-export";
import { exportFilename } from "@/lib/client/export-brand";
import { ExportSelectionCount, useExportSelection } from "./export-selection";

const ServiceSummaryExport = dynamic(() => import("./service-summary-export"));

export function ListExportButtons({ title, source, hidden, disabled }: {
  title: string; source: ListSource; hidden?: number[]; disabled?: boolean;
}) {
  const [busy, setBusy] = useState<"xlsx" | "pdf" | null>(null);
  const resource = pageResource(usePathname());
  const allowed = usePageActions(resource);
  const selection = useExportSelection();
  const [summaryOpen, setSummaryOpen] = useState(false);
  async function download(format: "xlsx" | "pdf") {
    setBusy(format);
    try {
      if (resource) await api("/api/page-export?resource=" + encodeURIComponent(resource));
      const { listData, workbook } = await import("@/lib/client/list-export");
      const data = await listData(title, source, hidden, selection?.ids);
      if (!data.rows.length || !data.headers.length) {
        notifications.show({ message: "No matching records to export.", color: "orange" });
        return;
      }
      const excel = format === "xlsx";
      const bytes = excel ? await workbook(data) : await (await import("@/lib/client/list-pdf")).listPdf(data);
      const type = excel ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf";
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
      const link = document.createElement("a");
      link.href = url;
      link.download = exportFilename(title + "." + format);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      notifications.show({ color: "red", message: "Export failed. Please try again." });
    } finally {
      setBusy(null);
    }
  }
  if (!allowed("export")) return null;
  const inactive = disabled || !!busy || (Array.isArray(source.rows) && !source.rows.length);
  return <Group gap={8} justify="flex-end" className={styles.actions}>
    <ExportSelectionCount />
      <Button type="button" variant="outline" color="#21833a" size="xs" disabled={inactive} loading={busy === "xlsx"}
        leftSection={<IconFileTypeXls size={19} className={styles.excel} aria-hidden />} onClick={() => download("xlsx")}>Export to Excel</Button>
      <Button type="button" variant="outline" color="#c5222b" size="xs" disabled={inactive} loading={busy === "pdf"}
        leftSection={<IconFileTypePdf size={19} className={styles.pdf} aria-hidden />} onClick={() => download("pdf")}>Export to PDF</Button>
    {source.serviceSummary && <Button type="button" variant="outline" color="#21833a" size="xs" disabled={!!busy}
      leftSection={<IconFileTypeXls size={19} className={styles.excel} aria-hidden />} onClick={() => setSummaryOpen(true)}>Monthly summary</Button>}
    {summaryOpen && source.serviceSummary && <ServiceSummaryExport initial={source.serviceSummary} onClose={() => setSummaryOpen(false)} />}
  </Group>;
}
