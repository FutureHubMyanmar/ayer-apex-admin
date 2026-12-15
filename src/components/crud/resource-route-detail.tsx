"use client";

import Link from "next/link";
import { Button, SimpleGrid, Text } from "@mantine/core";
import { useParams, useSearchParams } from "next/navigation";
import { forms } from "@/lib/client/fields";
import { useResourceItem } from "@/lib/client/use-resource";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import styles from "@/components/visitor/visitor-pass-create.module.css";
import { HIDDEN, label, renderValue } from "./record-view-modal";

export function ResourceRouteDetail() {
  const { resource, id } = useParams<{ resource: string; id: string }>();
  const params = useSearchParams();
  const requestedReturn = params.get("returnTo");
  const list = requestedReturn?.startsWith("/dashboard/") ? requestedReturn : "/dashboard";
  const item = useResourceItem(resource, id);
  const title = forms[resource]?.title ?? "Record";
  const detailLink = `/dashboard/resource-form/${encodeURIComponent(resource)}/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(list)}`;
  const editLink = `/dashboard/resource-form/${encodeURIComponent(resource)}/${encodeURIComponent(id)}/edit?returnTo=${encodeURIComponent(detailLink)}`;

  return <div className={styles.root}><div className={styles.workspace}>
    <section className={styles.heading}>
      <VisitorBreadcrumb items={[{ label: title, href: list }, { label: item.data?.code ?? "Details" }]} />
      <h1>{title} Details</h1>
      {params.get("readonly") !== "1" && forms[resource]?.fields.length && <Button component={Link} href={editLink}>Edit</Button>}
    </section>
    {item.isLoading ? <p role="status">Loading…</p> : item.data ?
      <SectionCard title={`${title} Information`} variant="detail">
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          {Object.entries(item.data).filter(([key, value]) => !HIDDEN.has(key) && typeof value !== "function").map(([key, value]) =>
            <div key={key}><Text size="xs" c="dimmed">{label(key)}</Text><Text size="sm" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{renderValue(value)}</Text></div>)}
        </SimpleGrid>
      </SectionCard> : <div role="alert"><p>Could not load this record.</p><Button onClick={() => void item.refetch()}>Try again</Button></div>}
  </div></div>;
}
