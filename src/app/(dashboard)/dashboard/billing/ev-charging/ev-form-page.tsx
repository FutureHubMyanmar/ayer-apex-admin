"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client/api";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import styles from "@/components/visitor/visitor-pass-create.module.css";
import { EvChargingForm } from "./create-modal";

export function EvFormPage({ edit = false }: { edit?: boolean }) {
  const { id } = useParams<{ id?: string }>();
  const router = useRouter();
  const list = "/dashboard/billing/ev-charging";
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["ev-charging", id],
    queryFn: () => api<Parameters<typeof EvChargingForm>[0]["bill"]>(`/api/ev-charging/${encodeURIComponent(id!)}`),
    enabled: edit && !!id, staleTime: 0, refetchOnMount: "always",
  });
  const title = edit ? "Edit EV Charging Bill" : "Create EV Charging Bill";
  return <div className={styles.root}><div className={styles.workspace}>
    <section className={styles.heading}><VisitorBreadcrumb items={[{ label: "EV Charging Bills", href: list }, { label: title }]} /><h1>{title}</h1></section>
    {edit && isLoading ? <p role="status">Loading…</p> : edit && (isError || !data) ?
      <RecordLoadPanel label="EV Charging Bill" list={list} error={error} retry={() => void refetch()} /> :
      <SectionCard title="Charging Information"><EvChargingForm bill={data} onClose={() => router.push(list)} /></SectionCard>}
  </div></div>;
}
