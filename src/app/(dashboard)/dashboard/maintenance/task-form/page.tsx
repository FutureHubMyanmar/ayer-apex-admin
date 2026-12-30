"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TaskEditor } from "@/components/maintenance/task-editor";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useResourceItem } from "@/lib/client/use-resource";
import styles from "@/components/visitor/visitor-pass-create.module.css";

function TaskForm() {
  const params = useSearchParams();
  const router = useRouter();
  const taskId = params.get("task") ?? undefined;
  const requestId = params.get("request") ?? undefined;
  const mode = params.get("mode");
  const requestedReturn = params.get("returnTo");
  const back = requestedReturn?.startsWith("/dashboard/") ? requestedReturn : "/dashboard/maintenance/orders";
  const task = useResourceItem("work-orders", taskId);
  const request = useResourceItem("maintenance-requests", requestId);
  const loading = (taskId && task.isLoading) || (requestId && request.isLoading);
  const failed = (taskId && !task.data) || (requestId && !request.data);
  const title = mode === "follow-up" ? "Create follow-up task" : mode === "edit" ? "Edit Task" : "Create Task";
  return <div className={styles.root}><div className={styles.workspace}>
    <section className={styles.heading}><VisitorBreadcrumb items={[{ label: "Maintenance", href: back }, { label: title }]} /><h1>{title}</h1></section>
    {loading ? <p role="status">Loading…</p> : failed ? <RecordLoadPanel label={taskId && !task.data ? "Work Order" : "Maintenance Request"} list={taskId && !task.data ? "/dashboard/maintenance/orders" : "/dashboard/maintenance"} error={task.error ?? request.error} retry={() => { if (taskId) void task.refetch(); if (requestId) void request.refetch(); }} /> :
      <TaskEditor page task={task.data} request={request.data} followUp={mode === "follow-up"} standalone={params.get("standalone") === "1"}
        onClose={() => router.push(back)} onSaved={(saved) => router.push(mode === "follow-up" || mode === "create-from-task" ? `/dashboard/maintenance/orders/${encodeURIComponent(saved.id)}` : back)} />}
  </div></div>;
}

export default function TaskFormPage() {
  return <Suspense fallback={<p>Loading…</p>}><TaskForm /></Suspense>;
}
