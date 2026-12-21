"use client";

import { Menu } from "@mantine/core";
import { IconChevronDown, IconDownload } from "@tabler/icons-react";
import type { ExportFormat } from "@/lib/client/dashboard-export";

export function DashboardExportMenu({ mm, onExport, disabled = false }: {
  mm: boolean;
  onExport: (format: ExportFormat) => void | Promise<void>;
  disabled?: boolean;
}) {
  return <Menu position="bottom-end" shadow="sm" withinPortal>
    <Menu.Target>
      <button type="button" data-export-button="ghost" disabled={disabled}>
        <IconDownload aria-hidden />{mm ? "ထုတ်ယူရန်" : "Export"}<IconChevronDown aria-hidden />
      </button>
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Item onClick={() => void onExport("xlsx")}>Excel (.xlsx)</Menu.Item>
      <Menu.Item onClick={() => void onExport("csv")}>CSV (.csv)</Menu.Item>
    </Menu.Dropdown>
  </Menu>;
}
