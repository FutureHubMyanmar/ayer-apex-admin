"use client";

import { usePathname } from "next/navigation";
import { notifications } from "@mantine/notifications";
import { pageResource } from "@/lib/page-actions";
import { api } from "@/lib/client/api";
import { usePageActions } from "./page-action-scope";
import { Menu } from "@mantine/core";
import { IconChevronDown, IconDownload } from "@tabler/icons-react";
import type { ExportFormat } from "@/lib/client/dashboard-export";

export function DashboardExportMenu({ mm, onExport, disabled = false, raised = false }: {
  raised?: boolean;
  mm: boolean;
  onExport: (format: ExportFormat) => void | Promise<void>;
  disabled?: boolean;
}) {
  const resource = pageResource(usePathname());
  const allowed = usePageActions(resource);
  if (!allowed("export")) return null;
  async function download(format: ExportFormat) {
    try {
      if (resource) await api("/api/page-export?resource=" + encodeURIComponent(resource));
      await onExport(format);
    } catch (err) {
      notifications.show({ color: "red", message: err instanceof Error ? err.message : "Export failed" });
    }
  }
  return <Menu position="bottom-end" shadow="sm" withinPortal>
    <Menu.Target>
      <button type="button" data-export-button={raised ? undefined : "ghost"} data-raised-export={raised || undefined} disabled={disabled}>
        <IconDownload aria-hidden />{mm ? "ထုတ်ယူရန်" : "Export"}{!raised && <IconChevronDown aria-hidden />}
      </button>
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Item onClick={() => void download("xlsx")}>Excel (.xlsx)</Menu.Item>
      <Menu.Item onClick={() => void download("csv")}>CSV (.csv)</Menu.Item>
    </Menu.Dropdown>
  </Menu>;
}
