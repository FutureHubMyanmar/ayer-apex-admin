"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge, Button } from "@mantine/core";
import { IconBuilding, IconCalendar, IconCheck, IconEdit, IconHome, IconPhone, IconUser, IconUserPlus, IconX } from "@tabler/icons-react";
import { AdminModal, AdminModalFooter } from "@/components/admin-ui/admin-modal";
import { ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useResourceItem } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import { DetailLoader } from "./detail-loader";
import { EditRecordButton } from "./edit-record-button";
import { useRecordActions } from "./record-actions";
import styles from "@/app/(dashboard)/dashboard/residents/directory/[id]/resident-detail.module.css";

const text = (v: unknown) => v == null || v === "" || v === "-" ? "—" : String(v);
const displayDate = (v: unknown) => typeof v === "string" && appDayjs(v).isValid() ? appDayjs(v).format("DD MMM YYYY") : "—";
const statusColor = (status: string) => status === "Completed" ? "green" : status === "Approved" ? "blue" : status === "Rejected" ? "red" : status === "Pending" ? "yellow" : "gray";

export function MoveRequestDetail() {
  const { id } = useParams<{ id: string }>();
  const [confirmReject, setConfirmReject] = useState(false);
  const request = useResourceItem("move-requests", id);
  const item = request.data;
  const { update, busy } = useRecordActions("move-requests", id);
  if (request.isLoading) return <DetailLoader />;
  if (!item) return <div role="alert">Move request could not be loaded. <Button variant="subtle" onClick={() => void request.refetch()}>Try again</Button> <Button component={Link} href="/dashboard/residents/move-in-out" variant="subtle">Back to requests</Button></div>;

  const unitId = item._raw.unitId as string | null | undefined;
  const unitHref = unitId ? `/dashboard/units/${encodeURIComponent(unitId)}` : undefined;
  const name = text(item.residentName);
  const fields = [
    { key: "resident", label: "Resident", value: name },
    { key: "unit", label: "Unit", value: text(item.unit) },
    { key: "date", label: "Date", value: displayDate(item._raw.date) },
    { key: "phone", label: "Phone", value: text(item._raw.phone) },
    { key: "type", label: "Type", value: text(item.type) },
    { key: "status", label: "Status", value: text(item.status) },
    { key: "remark", label: "Remark", value: text(item.remark) },
  ];
  const columns: DataTableColumn<(typeof fields)[number]>[] = [
    { key: "field", label: "Field", render: row => row.label },
    { key: "value", label: "Information", render: row => row.value },
  ];
  return <div className={styles.page}>
    <VisitorBreadcrumb items={[{ label: "Resident", href: "/dashboard/overview/residents" }, { label: "Move In / Move Out", href: "/dashboard/residents/move-in-out" }, { label: text(item.code) }]} />
    <header className={styles.profile}><div className={styles.profileTop}>
      <div className={styles.identity}><span className={styles.avatar}><IconUserPlus size={25} aria-hidden="true" /></span><div><div className={styles.nameLine}><h1>{text(item.type)} Request</h1><Badge color={statusColor(item.status)} variant="light">{text(item.status)}</Badge></div><p>Request ID: {text(item.code)}</p></div></div>
      <div className={styles.actions}>{unitHref && <Button component={Link} href={unitHref} variant="default" className={styles.secondary} leftSection={<IconBuilding size={18} />}>View Unit</Button>}<EditRecordButton resource="move-requests" row={item} className={styles.primary} leftSection={<IconEdit size={18} />}>Edit Request</EditRecordButton></div>
    </div><div className={styles.metadata}><span><IconUser />{name}</span><span><IconHome />Unit {text(item.unit)}</span><span><IconPhone />{text(item._raw.phone)}</span><span><IconCalendar />{displayDate(item._raw.date)}</span></div></header>
    <div className={styles.stats}>
      <div className={styles.stat}><span className={styles.statIcon}><IconUser /></span><div><span>Resident</span><strong>{name}</strong><small>Request name</small></div></div>
      <div className={styles.stat}><span className={styles.statIcon}><IconHome /></span><div><span>Unit</span><strong>{text(item.unit)}</strong><small>Requested residence</small></div></div>
      <div className={styles.stat}><span className={styles.statIcon}><IconCalendar /></span><div><span>Move date</span><strong>{displayDate(item._raw.date)}</strong><small>Myanmar time</small></div></div>
    </div>
    <div className={styles.grid}><SectionCard title="Move Request Information" variant="detail" icon={<IconUserPlus size={18} />} iconTone="pink" bodyClassName={styles.tableBody}>
      <ResponsiveDataTable label="Move Request Information" rows={fields} columns={columns} rowKey={row => row.key} serialNumber={{ label: "No." }} />
    </SectionCard>
      <div className={styles.side}><SectionCard title="Request actions" variant="detail" icon={<IconCheck size={18} />} iconTone="pink"><div className={styles.actions}>
        {item.status === "Pending" && <><Button variant="light" color="red" leftSection={<IconX size={16} />} loading={busy === "Rejected"} onClick={() => setConfirmReject(true)}>Reject</Button><Button color="#b0163f" leftSection={<IconCheck size={16} />} loading={busy === "Approved"} onClick={() => update({ status: "Approved" })}>Approve</Button></>}
        {item.status === "Approved" && <Button color="green" leftSection={<IconCheck size={16} />} loading={busy === "Completed"} onClick={() => update({ status: "Completed" })}>Mark as Completed</Button>}
        {!["Pending", "Approved"].includes(item.status) && <span>No actions available for this status.</span>}
      </div></SectionCard></div>
    </div>
    <AdminModal opened={confirmReject} onClose={() => setConfirmReject(false)} title="Reject move request?" closeDisabled={busy === "Rejected"}>
      <div style={{ padding: "24px", color: "#1a1c1c" }}>Are you sure you want to reject this move request?</div>
      <AdminModalFooter><Button variant="default" onClick={() => setConfirmReject(false)} disabled={busy === "Rejected"}>Cancel</Button><Button color="red" loading={busy === "Rejected"} onClick={() => { setConfirmReject(false); update({ status: "Rejected" }); }}>Reject</Button></AdminModalFooter>
    </AdminModal>
  </div>;
}
