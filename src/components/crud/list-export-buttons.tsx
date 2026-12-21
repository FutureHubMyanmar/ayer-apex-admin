"use client";

import { ActionIcon, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDownload, IconFileTypePdf, IconFileTypeXls } from "@tabler/icons-react";
import { useState } from "react";
import styles from "./list-export-buttons.module.css";
import type { ListSource } from "@/lib/client/list-export";
import { exportFilename } from "@/lib/client/export-brand";
import { ExportSelectionCount, useExportSelection } from "./export-selection";

export function ListExportButtons({ title, source, hidden, disabled }: {
  title: string; source: ListSource; hidden?: number[]; disabled?: boolean;
}) {
  const [busy, setBusy] = useState<"xlsx" | "pdf" | null>(null);
  const selection = useExportSelection();
  async function download(format: "xlsx" | "pdf") {
    setBusy(format);
    try {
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
  const inactive = disabled || !!busy || (Array.isArray(source.rows) && !source.rows.length);
  return <Group gap={8} justify="flex-end" className={styles.actions}>
    <ExportSelectionCount />
    <ActionIcon type="button" variant="subtle" className={`${styles.tool} ${styles.excel}`} aria-label="Export Excel" title="Download Excel"
      disabled={inactive} loading={busy === "xlsx"} onClick={() => download("xlsx")}>
      <span className={styles.fileIcon}><IconFileTypeXls size={19} aria-hidden /><IconDownload className={styles.downloadIcon} size={10} aria-hidden /></span>
    </ActionIcon>
    <ActionIcon type="button" variant="subtle" className={`${styles.tool} ${styles.pdf}`} aria-label="Export PDF" title="Download PDF"
      disabled={inactive} loading={busy === "pdf"} onClick={() => download("pdf")}>
      <span className={styles.fileIcon}><IconFileTypePdf size={19} aria-hidden /><IconDownload className={styles.downloadIcon} size={10} aria-hidden /></span>
    </ActionIcon>
  </Group>;
}
