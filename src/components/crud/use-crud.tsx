"use client";

import { useState } from "react";
import { Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { cancelButtonProps } from "@/components/crud/form-action-props";
import { useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { RecordViewModal } from "./record-view-modal";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { visitorResourcePaths } from "./visitor-styled-resources";
import { usePathname, useRouter } from "next/navigation";

const pageFormResources = new Set([
  "payment-types", "payment-methods", "document-types", "resident-types", "staff-types",
  "request-types", "utility-bill-types", "unit-types",
  "parking-slots", "vehicles", "guest-parking", "parking-fees",
  "amenities", "pool-bookings", "gym-bookings", "meeting-bookings", "bbq-bookings", "event-bookings",
  "announcements", "notices", "broadcasts", "feedback", "panoramas",
  "staff", "shifts", "attendance", "documents", "technicians", "maintenance-requests",
  "preventive-tasks", "complaints", "work-orders", "invoices", "utility-bills", "internet-bills", "entertainment-bills",
  "maintenance-fees", "expenses", "financial-reports", "late-fees", "refunds", "payments",
]);

/**
 * Everything a list page needs: the rows, and Add / Edit / Delete handlers with their modal.
 *
 *   const crud = useCrud("invoices");
 *   crud.rows ... <Button onClick={crud.openCreate}> ... {crud.modal}
 */
export function useCrud(resource: string, params?: Record<string, string | undefined>, loadList = true) {
  const router = useRouter();
  const pathname = usePathname();
  const list = useResourceList(resource, params, loadList);
  const { remove } = useResourceMutations(resource);
  const base = "/dashboard/resource-form/" + encodeURIComponent(resource);
  const returnQuery = () => new URLSearchParams({ returnTo: pathname + window.location.search });
  const accountList = (resource === "users" || resource === "roles") && pathname === "/dashboard/user-management/" + resource;
  const openCreate = (overrides?: Record<string, unknown>) => {
    const query = returnQuery();
    if (overrides && !("nativeEvent" in overrides)) {
      const key = crypto.randomUUID();
      sessionStorage.setItem("resource-form:" + key, JSON.stringify(overrides));
      query.set("draft", key);
    } else if (accountList) {
      router.push(pathname + "/create");
      return;
    }
    router.push(base + "/create?" + query);
  };
  const openEdit = (row: ResourceRow) => {
    const id = encodeURIComponent(row.id);
    const dedicated = visitorResourcePaths[resource];
    if (accountList) router.push(pathname + "/" + id + "/edit");
    else if (dedicated && pathname === dedicated.list) router.push(dedicated.list + "/" + id + "/edit");
    else router.push(base + "/" + id + "/edit?" + returnQuery());
  };
  const [viewing, setViewing] = useState<{ row: ResourceRow; editable: boolean } | null>(null);
  const [deleteRow, setDeleteRow] = useState<ResourceRow | null>(null);
  /** Read-only details modal; pass editable: false for logs and other records that can't be edited */
  const openView = (row: ResourceRow, opts?: { editable?: boolean }) => {
    if (!pathname.startsWith("/dashboard/visitors") && (pageFormResources.has(resource) || resource === "users" || resource === "roles" || resource === "access-logs")) {
      const query = new URLSearchParams({ returnTo: pathname + window.location.search });
      if (opts?.editable === false) query.set("readonly", "1");
      router.push(`/dashboard/resource-form/${encodeURIComponent(resource)}/${encodeURIComponent(row.id)}?${query}`);
      return;
    }
    setViewing({ row, editable: opts?.editable ?? true });
  };

  const confirmDelete = (row: ResourceRow) => {
    if (pathname.startsWith("/dashboard/visitors")) {
      modals.openConfirmModal({
        cancelProps: cancelButtonProps,
        title: "Delete record",
        centered: true,
        children: <Text size="sm">Are you sure you want to delete <b>{row.code ?? row.name ?? "this record"}</b>? This cannot be undone.</Text>,
        labels: { confirm: "Delete", cancel: "Cancel" },
        confirmProps: { color: "red" },
        onConfirm: () => remove.mutate(row.id),
      });
      return;
    }
    setDeleteRow(row);
  };

  const modal = (
    <>
      <RecordViewModal resource={resource} row={viewing?.row ?? null} onClose={() => setViewing(null)} onEdit={viewing?.editable ? openEdit : undefined} visitorStyled={!pathname.startsWith("/dashboard/visitors")} />
      <ConfirmDeleteModal opened={!!deleteRow} onClose={() => setDeleteRow(null)}
        onConfirm={() => { if (deleteRow) remove.mutate(deleteRow.id, { onSuccess: () => setDeleteRow(null) }); }}
        title="Delete record" message="Are you sure you want to delete this record?" warning="This cannot be undone."
        recordCode={deleteRow?.code} recordName={deleteRow?.name} confirmLabel="Delete" cancelLabel="Cancel" closeLabel="Close modal" loading={remove.isPending} />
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
