"use client";

import { Button } from "@mantine/core";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "@/components/visitor/visitor-pass-create.module.css";
import { useResourceItem } from "@/lib/client/use-resource";
import { useTranslation } from "@/hooks/useTranslation";
import { ResourceFormModal } from "./resource-form-modal";
import { visitorResourcePaths } from "./visitor-styled-resources";

export function ResourceEditPage({ resource, listHref, resourceLabel }: { resource: string; listHref?: string; resourceLabel?: string }) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { lang } = useTranslation();
  const { data, isLoading, refetch } = useResourceItem(resource, id);
  const destination = visitorResourcePaths[resource];
  const list = listHref ?? destination.list;
  const label = resourceLabel ?? destination.label;
  const detail = listHref ? list : `${list}/${encodeURIComponent(id)}`;
  return <div className={styles.root} lang={lang === "mm" ? "my" : "en"}>
    <div className={styles.workspace}>
      <section className={styles.heading}>
        <VisitorBreadcrumb items={[{ label, href: list }, { label: data?.code ?? "Details", href: detail }, { label: `Edit ${label}` }]} />
        <h1>Edit {label}</h1><p>Update the information below and save your changes.</p>
      </section>
      {isLoading ? <p role="status">Loading…</p> : data
        ? <ResourceFormModal mode="page" resource={resource} opened row={data} onClose={() => router.push(detail)} />
        : <div role="alert"><p>Could not load this record.</p><Button onClick={() => void refetch()}>Try again</Button> <Button component={Link} href={list} variant="subtle">Back</Button></div>}
    </div>
  </div>;
}
