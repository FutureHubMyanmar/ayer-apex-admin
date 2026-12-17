"use client";

import { ListExportButtons } from "./list-export-buttons";
import { ExportSelectionProvider } from "./export-selection";
import type { ListSource } from "@/lib/client/list-export";
import { ActionIcon, Checkbox, Group, Paper, Popover, Text, TextInput } from "@mantine/core";
import { IconColumns3, IconFilter, IconSearch } from "@tabler/icons-react";
import { useId, useRef, useState, type ReactNode } from "react";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ResourceListFilterContext } from "./resource-list-context";
import { StatusTabs, type StatusTabsProps } from "@/components/admin-ui/status-tabs";
import styles from "./resource-list-panel.module.css";

export function matchesResourceSearch(row: ResourceRow, query: string, fields: string[]) {
  const term = query.trim().toLocaleLowerCase();
  return !term || fields.some((field) => String(row[field] ?? "").toLocaleLowerCase().includes(term));
}

export function ResourceListPanel({ exportSource, title, subtitle, toolbarAction, search, onSearchChange, filterTabs, children, showFilters = true, filtersActive = false, onFiltersOpenChange }: {
  exportSource: ListSource;
  title: string;
  subtitle?: string;
  toolbarAction?: ReactNode;
  search: string;
  onSearchChange: (value: string) => void;
  filterTabs?: StatusTabsProps;
  showFilters?: boolean;
  filtersActive?: boolean;
  onFiltersOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [columns, setColumns] = useState<{ index: number; label: string }[]>([]);
  const [hidden, setHidden] = useState<number[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = `resource-list-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const readColumns = () => {
    const headers = panelRef.current?.querySelectorAll("thead tr:first-child th:not([data-export-select])");
    if (!headers) return;
    setColumns(Array.from(headers).flatMap((header, index) => {
      const label = header.textContent?.trim();
      return label && !header.hasAttribute("data-actions-column") ? [{ index: index + 1, label }] : [];
    }));
  };

  return <ExportSelectionProvider><ResourceListFilterContext.Provider value={filtersOpen}>
    <Paper ref={panelRef} className={`${styles.panel} dashboard-resource-list`} withBorder shadow="sm" radius="md" id={id}>
      <Group className={styles.toolbar} data-with-middle={filterTabs ? true : undefined} justify="space-between" wrap="wrap">
        <div className={`${styles.title} dashboard-heading`}>{title}{subtitle && <Text size="xs" c="dimmed">{subtitle}</Text>}</div>
        {filterTabs && <StatusTabs {...filterTabs} label={filterTabs.label ?? title} />}
        <Group className={styles.toolbarActions} gap={4} data-extra-action={toolbarAction ? true : undefined}>
          {toolbarAction}
          <ListExportButtons title={title} source={exportSource} hidden={hidden} />
          {showFilters && <ActionIcon type="button" variant="subtle" className={styles.tool} data-active={filtersOpen || filtersActive || undefined}
            aria-label="Filters" aria-expanded={filtersOpen} onClick={() => {
              setFiltersOpen(!filtersOpen);
              onFiltersOpenChange?.(!filtersOpen);
            }}><IconFilter size={19} /></ActionIcon>}
          <ActionIcon type="button" variant="subtle" className={styles.tool} data-active={searchOpen || Boolean(search) || undefined}
            aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen((value) => !value)}><IconSearch size={19} /></ActionIcon>
          <Popover position="bottom-end" withinPortal shadow="md" onOpen={readColumns}>
            <Popover.Target><ActionIcon type="button" variant="subtle" className={styles.tool} aria-label="Show columns" data-active={hidden.length > 0 || undefined}><IconColumns3 size={19} /></ActionIcon></Popover.Target>
            <Popover.Dropdown>
              <Text fw={600} size="sm" mb="xs">Show columns</Text>
              {columns.map((column) => <Checkbox key={column.index} mb="xs" size="xs" color="#b0163f" label={column.label}
                checked={!hidden.includes(column.index)} disabled={exportSource.columns[column.index - 1] != null && !hidden.includes(column.index) &&
                  !columns.some(other => other.index !== column.index && exportSource.columns[other.index - 1] != null && !hidden.includes(other.index))}
                onChange={() => setHidden((current) => current.includes(column.index) ? current.filter((index) => index !== column.index) : [...current, column.index])} />)}
            </Popover.Dropdown>
          </Popover>
        </Group>
      </Group>
      {searchOpen && <div className={styles.search}><TextInput aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}...`} value={search}
        onChange={(event) => onSearchChange(event.currentTarget.value)} leftSection={<IconSearch size={17} />} /></div>}
      {hidden.length > 0 && <style>{hidden.map((index) => `#${id} table > thead > tr > th:nth-child(${index} of :not([data-export-select])), #${id} table > tbody > tr > td:nth-child(${index} of :not([data-export-select])):not([colspan]), #${id} [data-list-column="${index}"] { display: none; }`).join("\n")}</style>}
      <div className={styles.content}>{children}</div>
    </Paper>
  </ResourceListFilterContext.Provider></ExportSelectionProvider>;
}
