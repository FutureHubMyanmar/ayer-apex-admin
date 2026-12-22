"use client";

import { Button, Group, Menu } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconChevronDown, IconDownload, IconFileTypePdf, IconFileTypeXls } from "@tabler/icons-react";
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
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <Button type="button" variant="subtle" color="gray" size="xs" leftSection={<IconDownload size={16} />} rightSection={<IconChevronDown size={14} />}
          disabled={inactive} loading={!!busy}>Export</Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconFileTypeXls size={19} className={styles.excel} aria-hidden />} onClick={() => download("xlsx")}>Export Excel</Menu.Item>
        <Menu.Item leftSection={<IconFileTypePdf size={19} className={styles.pdf} aria-hidden />} onClick={() => download("pdf")}>Export PDF</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  </Group>;
}
