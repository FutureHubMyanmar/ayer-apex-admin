"use client";

import { useTranslation } from "@/hooks/useTranslation";
import { Skeleton, ActionIcon, Button, Checkbox, Pagination, Popover, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconColumns3, IconSelector } from "@tabler/icons-react";
import { Fragment, type CSSProperties, type Key, type ReactNode } from "react";
import { SERIAL_COLUMN_KEY } from "@/lib/admin-ui/table-column-visibility";
import type { TableColumnVisibility } from "./use-table-column-visibility";
import styles from "./responsive-data-table.module.css";
import { ExportSelectAll, ExportSelectRow, useExportSelection } from "@/components/crud/export-selection";

export type DataTableSort = { key: string; direction: "asc" | "desc" };

export type DataTableColumn<Row> = {
  key: string;
  label: ReactNode;
  render: (row: Row) => ReactNode;
  cellStyle?: (row: Row) => CSSProperties | undefined;
  footer?: ReactNode;
  sortKey?: string;
  align?: "left" | "center" | "right";
};

export type DataTablePagination = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  label: string;
  previousLabel: string;
  nextLabel: string;
  pageLabel: (page: number) => string;
  /** Used to continue serial numbers across pages when numbering is enabled. */
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
};

export type DataTableSerialNumber = {
  label: ReactNode;
  /** Override the first visible number, for example for server-side pagination. */
  start?: number;
};

export type DataTableVisibilityLabels = { button: string; title: string; showAll: string; storageError: string; minimumOne?: string };

const defaultVisibilityLabels: DataTableVisibilityLabels = {
  button: "Columns", title: "Show columns", showAll: "Show all",
  storageError: "Column preferences could not be saved in this browser.",
  minimumOne: "Keep at least one data column visible.",
};

/** Column picker that can also be placed in a page's own table toolbar. */
export function DataTableColumnVisibilityControl<Row>({
  columns, serialNumber, visibility, labels = defaultVisibilityLabels, iconOnly = false, className,
}: {
  columns: DataTableColumn<Row>[];
  serialNumber?: DataTableSerialNumber;
  visibility: TableColumnVisibility;
  labels?: DataTableVisibilityLabels;
  iconOnly?: boolean;
  className?: string;
}) {
  const shownColumns = columns.filter((column) => visibility.isVisible(column.key));
  const showSerial = !!serialNumber && visibility.isVisible(SERIAL_COLUMN_KEY);
  return <Popover position="bottom-end" withinPortal shadow="md" width={220}>
    <Popover.Target>{iconOnly
      ? <ActionIcon type="button" variant="subtle" className={className} aria-label={labels.button} title={labels.button}
        data-active={visibility.hidden.length > 0 || undefined} disabled={!visibility.ready}><IconColumns3 size={18} aria-hidden="true" /></ActionIcon>
      : <Button type="button" variant="default" className={styles.columnsButton} leftSection={<IconColumns3 size={16} />} disabled={!visibility.ready}>{labels.button}</Button>}
    </Popover.Target>
    <Popover.Dropdown className={styles.columnsDropdown}>
      <div className={styles.columnsTitle}>{labels.title}</div>
      {serialNumber && <Checkbox className={styles.columnOption} size="xs" color="#b0163f" label={serialNumber.label} checked={showSerial} onChange={() => visibility.toggle(SERIAL_COLUMN_KEY)} />}
      {columns.map((column) => <Checkbox key={column.key} className={styles.columnOption} size="xs" color="#b0163f" label={column.label}
        checked={visibility.isVisible(column.key)} disabled={visibility.isVisible(column.key) && shownColumns.length <= 1} onChange={() => visibility.toggle(column.key)} />)}
      {shownColumns.length <= 1 && <div className={styles.columnsHint}>{labels.minimumOne ?? defaultVisibilityLabels.minimumOne}</div>}
      <Button type="button" variant="subtle" className={styles.showAll} onClick={visibility.showAll}>{labels.showAll}</Button>
    </Popover.Dropdown>
  </Popover>;
}

export type ResponsiveDataTableProps<Row> = {
  label: string;
  /** Rows to display on the current page; filtering and pagination remain with the caller. */
  rows: Row[];
  /** Allow small dashboard tables to fit their card instead of the list minimum width. */
  fitContainer?: boolean;
  columns: DataTableColumn<Row>[];
  rowKey: (row: Row) => Key;
  onRowClick?: (row: Row) => void;
  /** Return null for collapsed rows. Details span all visible columns or follow the mobile card. */
  renderRowDetails?: (row: Row) => ReactNode;
  maxBodyHeight?: CSSProperties["maxHeight"];
  /** The second argument is the row index on the current page. */
  renderMobileCard?: (row: Row, index: number, isColumnVisible: (key: string) => boolean) => ReactNode;
  sort?: DataTableSort | null;
  onSort?: (key: string) => void;
  loading?: boolean;
  message?: ReactNode;
  /** Render the empty message in the table body, before any totals. */
  emptyInTable?: boolean;
  footer?: ReactNode;
  pagination?: DataTablePagination;
  serialNumber?: DataTableSerialNumber;
  footerClassName?: string;
  /** Each table uses a stable page-specific preference via useTableColumnVisibility. */
  visibility?: TableColumnVisibility;
  visibilityLabels?: DataTableVisibilityLabels;
  /** Use "external" when DataTableColumnVisibilityControl is rendered in a custom toolbar. */
  visibilityControlPlacement?: "inline" | "external";
};

/** Shared desktop table with an optional card layout for narrow screens. */
export function ResponsiveDataTable<Row>({
  label, rows, columns, fitContainer, rowKey, onRowClick, renderRowDetails, maxBodyHeight, renderMobileCard, sort, onSort, loading, message, emptyInTable = false, footer, pagination, serialNumber, footerClassName, visibility, visibilityLabels, visibilityControlPlacement = "inline",
}: ResponsiveDataTableProps<Row>) {
  const { lang } = useTranslation();
  const serialStart = serialNumber?.start ?? (pagination?.pageSize ? (pagination.page - 1) * pagination.pageSize + 1 : 1);
  const selection = useExportSelection();
  const selectAll = selection && <ExportSelectAll ids={rows.map(row => String(rowKey(row)))} />;
  const selectRow = (row: Row) => <ExportSelectRow id={String(rowKey(row))} />;
  const isVisible = (key: string) => visibility?.isVisible(key) ?? true;
  const shownColumns = columns.filter((column) => isVisible(column.key));
  const showSerial = !!serialNumber && isVisible(SERIAL_COLUMN_KEY);
  const colSpan = Math.max(1, shownColumns.length + (selection ? 1 : 0) + (showSerial ? 1 : 0));
  const details = renderRowDetails && rows.map(row => renderRowDetails(row));
  const visibilityText = visibilityLabels ?? defaultVisibilityLabels;
  const minWidth = visibility ? Math.max(260, Math.round(760 * shownColumns.length / Math.max(columns.length, 1)) + (showSerial ? 60 : 0)) : undefined;
  return (
    <div className={styles.root} data-mobile-cards={renderMobileCard ? "true" : undefined} data-serial={showSerial ? "true" : undefined}>
      {visibility && visibilityControlPlacement === "inline" && <div className={styles.visibilityBar}>
        {visibility.storageError && <span className={styles.storageError} role="status">{visibilityText.storageError}</span>}
        <DataTableColumnVisibilityControl columns={columns} serialNumber={serialNumber} visibility={visibility} labels={visibilityText} />
      </div>}
      <div hidden={!!visibility && !visibility.ready}>
      <div className={styles.tableScroll} style={{ maxHeight: maxBodyHeight }}>
        <table data-fit={fitContainer || undefined} className={styles.table} aria-label={label} style={{ minWidth }}>
          <thead><tr>{selection && <th scope="col" data-export-select>{selectAll}</th>}{showSerial && <th scope="col" className={styles.serialHeader}>{serialNumber?.label}</th>}{shownColumns.map((column) => {
            const active = !!column.sortKey && sort?.key === column.sortKey;
            return <th key={column.key} scope="col" data-actions-column={column.key === "actions" || undefined} style={{ textAlign: column.align }}
              aria-sort={active ? (sort?.direction === "asc" ? "ascending" : "descending") : undefined}>
              {column.sortKey && onSort ? <UnstyledButton type="button" className={styles.sortButton} data-sorted={active || undefined} onClick={() => onSort(column.sortKey!)}>
                {column.label}{active
                  ? sort?.direction === "asc" ? <IconChevronUp size={14} aria-hidden="true" /> : <IconChevronDown size={14} aria-hidden="true" />
                  : <IconSelector size={14} aria-hidden="true" />}
              </UnstyledButton> : column.label}
            </th>;
          })}</tr></thead>
          <tbody>{rows.map((row, index) => <Fragment key={rowKey(row)}>
          <tr
            style={onRowClick ? { cursor: "pointer" } : undefined}
            onClick={onRowClick ? event => {
              if (!(event.target as Element).closest("a, button, input, label, [data-export-select]")) onRowClick(row);
            } : undefined}>
            {selection && <td data-export-select>{selectRow(row)}</td>}
            {showSerial && <td className={styles.serialCell}>{serialStart + index}</td>}
            {shownColumns.map((column) => <td key={column.key} style={{ textAlign: column.align, ...column.cellStyle?.(row) }}>{column.render(row)}</td>)}
          </tr>
          {details?.[index] != null && <tr><td colSpan={colSpan}>{details[index]}</td></tr>}
          </Fragment>)}{emptyInTable && !rows.length && message && <tr>
            <td colSpan={colSpan} className={styles.emptyCell} role="status">{message}</td>
          </tr>}</tbody>
          {shownColumns.some(column => column.footer != null) && <tfoot><tr>
            {selection && <td />}{showSerial && <td />}
            {shownColumns.map(column => <td key={column.key} style={{ textAlign: column.align }}>{column.footer}</td>)}
          </tr></tfoot>}
        </table>
      </div>
      {renderMobileCard && <div className={styles.mobileList} role="list" aria-label={label}
        style={maxBodyHeight != null ? { maxHeight: maxBodyHeight, overflow: "auto" } : undefined}>
        {selection && <div className={styles.mobileCheck}>{selectAll}</div>}
        {rows.map((row, index) => <div key={rowKey(row)} className={styles.mobileItem} role="listitem">
          {selection && <div className={styles.mobileCheck}>{selectRow(row)}</div>}
          {renderMobileCard(row, index, isVisible)}
          {details?.[index]}
        </div>)}
      </div>}
      {loading && !rows.length && <div className={styles.skeleton} aria-hidden="true">
        {[90, 75, 85].map(width => <Skeleton key={width} height={16} width={width + "%"} />)}
      </div>}
      {message && !(emptyInTable && !rows.length) && <div className={styles.message} role="status">{message}</div>}
      </div>
      {(footer || pagination) && <div className={`${styles.footer} ${footerClassName ?? ""}`}>
        {footer}
        {pagination?.onPageSizeChange && <label className={styles.pageSize}>
          {lang === "mm" ? "တစ်မျက်နှာလျှင်" : "Rows per page"}
          <select value={pagination.pageSize} onChange={event => pagination.onPageSizeChange?.(Number(event.target.value))}>
            {[10, 25, 50, 100].map(size => <option key={size}>{size}</option>)}
          </select>
        </label>}
        {pagination && <Pagination role="navigation" aria-label={pagination.label} total={Math.max(1, pagination.totalPages)} value={pagination.page} onChange={pagination.onChange}
          size="sm" gap={4} color="#b0163f" radius="sm" classNames={{ control: styles.pageControl }}
          getControlProps={(control) => control === "previous" ? { "aria-label": pagination.previousLabel } : control === "next" ? { "aria-label": pagination.nextLabel } : {}}
          getItemProps={(number) => ({ "aria-label": pagination.pageLabel(number) })} />}
      </div>}
    </div>
  );
}
