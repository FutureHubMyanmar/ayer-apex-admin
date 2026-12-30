"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@mantine/core";
import { forms } from "@/lib/client/fields";
import { useResourceItem } from "@/lib/client/use-resource";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "@/components/visitor/visitor-pass-create.module.css";
import { ResourceFormModal } from "./resource-form-modal";
import { resourceListHref } from "./resource-list-href";
import { RecordLoadPanel } from "./record-load-panel";
import { useCanCreateInvoice } from "@/components/dashboard/invoice-creation-access";

export function ResourceRouteForm({ edit = false }: { edit?: boolean }) {
  const { resource, id } = useParams<{ resource: string; id?: string }>();
  const router = useRouter();
  const requestedReturn = useSearchParams().get("returnTo");
  const room = useSearchParams().get("room");
  const staffId = useSearchParams().get("staffId");
  const draft = useSearchParams().get("draft");
  const list = requestedReturn?.startsWith("/dashboard/") && !requestedReturn.startsWith("//")
    ? requestedReturn : "/dashboard";
  const config = forms[resource];
  const canCreate = useCanCreateInvoice();
  const item = useResourceItem(resource, edit ? id : undefined);
  const [prefill, setPrefill] = useState<Record<string, unknown> | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(!draft);
  const [draftError, setDraftError] = useState(false);

  useEffect(() => {
    if (!draft) return;
    try {
      const value = sessionStorage.getItem(`resource-form:${draft}`);
      if (value) {
        const data = JSON.parse(value) as Record<string, unknown>;
        for (const field of config?.fields ?? []) {
          if ((field.type === "date" || field.type === "datetime") && typeof data[field.name] === "string") {
            data[field.name] = new Date(data[field.name] as string);
          }
        }
        setPrefill(data);
      } else setDraftError(true);
    } catch {
      setDraftError(true);
    } finally {
      setDraftLoaded(true);
    }
  }, [draft, config]);

  if (!edit && resource === "invoices" && !canCreate) return <p role="alert">You do not have permission to create invoices.</p>;
  if (!config?.fields.length) return <p role="alert">This form is unavailable.</p>;
  const title = `${edit ? "Edit" : "Create"} ${config.title}`;
  const lockedStaff = !edit && staffId && ["attendance", "shifts"].includes(resource);
  return <div className={styles.root}>
    <div className={styles.workspace}>
      <section className={styles.heading}>
        <VisitorBreadcrumb items={[{ label: config.title, href: list }, { label: title }]} />
        <h1>{title}</h1>
        {(!edit || item.data) && <p>{edit ? "Update the information below and save your changes." : "Enter the information below and save your changes."}</p>}
      </section>
      {!draftLoaded || (edit && item.isLoading) ? <p role="status">Loading…</p> :
        draftError ? <div role="alert"><p>Could not restore the pre-filled information. Return to the previous page and try again.</p><Button onClick={() => router.push(list)}>Back</Button></div> :
        edit && !item.data ? <RecordLoadPanel label={config.title} error={item.error} list={resourceListHref(resource, list)} retry={() => void item.refetch()} /> :
        <ResourceFormModal mode="page" resource={resource} opened row={item.data}
          overrides={prefill ?? (lockedStaff ? { staffId } : !edit && room && ["gym-bookings", "pool-bookings", "meeting-bookings", "bbq-bookings", "event-bookings"].includes(resource) ? { room } : undefined)}
          lockOverrides={Boolean(lockedStaff || (!edit && room && ["gym-bookings", "pool-bookings", "meeting-bookings", "bbq-bookings", "event-bookings"].includes(resource)))}
          onClose={() => router.push(list)} />}
    </div>
  </div>;
}
