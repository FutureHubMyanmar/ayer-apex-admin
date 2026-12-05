"use client";

import { cancelButtonProps } from "@/components/crud/form-action-props";

import { useState } from "react";
import { Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { ResourceFormModal } from "./resource-form-modal";
import { RecordViewModal } from "./record-view-modal";

/**
 * Everything a list page needs: the rows, and Add / Edit / Delete handlers with their modal.
 *
 *   const crud = useCrud("invoices");
 *   crud.rows ... <Button onClick={crud.openCreate}> ... {crud.modal}
 */
export function useCrud(resource: string, params?: Record<string, string | undefined>) {
  const list = useResourceList(resource, params);
  const { remove } = useResourceMutations(resource);
  const [state, setState] = useState<{ opened: boolean; row: ResourceRow | null; overrides?: Record<string, unknown> }>({
    opened: false,
    row: null,
  });

  const openCreate = (overrides?: Record<string, unknown>) =>
    // Guard against React click events being passed as overrides
    setState({ opened: true, row: null, overrides: overrides && !("nativeEvent" in overrides) ? overrides : undefined });
  const openEdit = (row: ResourceRow) => setState({ opened: true, row });
  const [viewing, setViewing] = useState<{ row: ResourceRow; editable: boolean } | null>(null);
  /** Read-only details modal; pass editable: false for logs and other records that can't be edited */
  const openView = (row: ResourceRow, opts?: { editable?: boolean }) => setViewing({ row, editable: opts?.editable ?? true });
  const close = () => setState((s) => ({ ...s, opened: false }));

  const confirmDelete = (row: ResourceRow) =>
    modals.openConfirmModal({
      cancelProps: cancelButtonProps,
      title: "Delete record",
      centered: true,
      children: (
        <Text size="sm">
          Are you sure you want to delete <b>{row.code ?? row.name ?? "this record"}</b>? This cannot be undone.
        </Text>
      ),
      labels: { confirm: "Delete", cancel: "Cancel" },
      confirmProps: { color: "red" },
      onConfirm: () => remove.mutate(row.id),
    });

  const modal = (
    <>
      <ResourceFormModal resource={resource} opened={state.opened} onClose={close} row={state.row} overrides={state.overrides} />
      <RecordViewModal row={viewing?.row ?? null} onClose={() => setViewing(null)} onEdit={viewing?.editable ? openEdit : undefined} />
    </>
  );

  return {
    rows: list.rows,
    isLoading: list.isLoading,
    error: list.error,
    refetch: list.refetch,
    openCreate,
    openEdit,
    openView,
    confirmDelete,
    modal,
  };
}
