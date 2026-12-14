"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Badge, Button, Tabs } from "@mantine/core";
import { IconBuilding, IconEdit, IconHome, IconId, IconPhone, IconTrash, IconUser, IconUsers } from "@tabler/icons-react";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useResourceItem, useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { DetailLoader } from "./detail-loader";
import { EditRecordButton } from "./edit-record-button";
import styles from "@/app/(dashboard)/dashboard/residents/directory/[id]/resident-detail.module.css";

const value = (input: unknown) => input == null || input === "" || input === "-" ? "—" : String(input);

export function FamilyMemberDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<string | null>("overview");
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [deleting, setDeleting] = useState(false);
  const member = useResourceItem("family-members", id);
  const item = member.data;
  const residentId = item?._raw.residentId as string | undefined;
  const unitId = item?.unitId as string | undefined;
  const family = useResourceList("family-members", { residentId }, !!residentId);
  const resident = useResourceItem("residents", residentId);
  const { remove } = useResourceMutations("family-members");
  if (member.isLoading) return <DetailLoader />;
  if (!item) return <div role="alert">Family member could not be loaded. <Button variant="subtle" onClick={() => void member.refetch()}>Try again</Button> <Button component={Link} href="/dashboard/residents/family" variant="subtle">Back to family members</Button></div>;

  const residentHref = residentId ? `/dashboard/residents/directory/${encodeURIComponent(residentId)}` : undefined;
  const unitHref = unitId ? `/dashboard/units/${encodeURIComponent(unitId)}` : undefined;
  const changeSort = (key: string) => setSort(current => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }));
  const rows = [...family.rows];
  if (sort) rows.sort((a, b) => String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), undefined, { numeric: true, sensitivity: "base" }) * (sort.direction === "asc" ? 1 : -1));
  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "name", label: "Name", sortKey: "name", render: row => <Link href={`/dashboard/residents/family/${encodeURIComponent(row.id)}`}>{value(row.name)}</Link> },
    { key: "relation", label: "Relationship", sortKey: "relation", render: row => value(row.relation) },
    { key: "phone", label: "Phone", sortKey: "phone", render: row => value(row.phone) },
    { key: "status", label: "Status", sortKey: "status", render: row => value(row.status) },
  ];
  const familyTable = <ResponsiveDataTable label="Family members" rows={rows} columns={columns} rowKey={row => row.id} serialNumber={{ label: "No." }} sort={sort} onSort={changeSort}
    message={!residentId ? "No primary resident is assigned." : family.isLoading ? "Loading family members…" : family.isError ? "Family members could not be loaded." : !rows.length ? "No family members recorded." : undefined} />;

  return <div className={styles.page}>
    <VisitorBreadcrumb items={[{ label: "Resident", href: "/dashboard/overview/residents" }, { label: "Family Members", href: "/dashboard/residents/family" }, { label: value(item.code) }]} />
    <header className={styles.profile}><div className={styles.profileTop}>
      <div className={styles.identity}><span className={styles.avatar}>{String(item.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase()}</span><div><div className={styles.nameLine}><h1>{value(item.name)}</h1><Badge color={item.status === "Active" ? "green" : "gray"} variant="light">{value(item.status)}</Badge><Badge color="red" variant="light">{value(item.relation)}</Badge></div><p>Family Member ID: {value(item.code)}</p></div></div>
      <div className={styles.actions}>{unitHref && <Button component={Link} href={unitHref} variant="default" className={styles.secondary} leftSection={<IconBuilding size={18} />}>View Unit</Button>}<EditRecordButton resource="family-members" row={item} className={styles.primary} leftSection={<IconEdit size={18} />}>Edit Profile</EditRecordButton></div>
    </div><div className={styles.metadata}><span><IconHome />Unit {value(item.unit)}</span><span><IconUser />Primary resident: {value(item.primaryResident)}</span><span><IconId />Relationship: {value(item.relation)}</span><span><IconPhone />{value(item.phone)}</span></div></header>
    <Tabs value={tab} onChange={value => { setTab(value); setSort(null); }} color="#b0163f" classNames={{ list: styles.tabList, tab: styles.tab }}><Tabs.List><Tabs.Tab value="overview">Overview</Tabs.Tab><Tabs.Tab value="household">Household</Tabs.Tab></Tabs.List></Tabs>
    {tab === "overview" ? <><div className={styles.stats}>
      <div className={styles.stat}><span className={styles.statIcon}><IconUser /></span><div><span>Primary resident</span><strong>{value(item.primaryResident)}</strong><small>{resident.isLoading ? "Loading…" : resident.data ? value(resident.data.status) : resident.isError ? "Unavailable" : "Resident record"}</small></div></div>
      <div className={styles.stat}><span className={styles.statIcon}><IconId /></span><div><span>Age</span><strong>{value(item.age)}</strong><small>Years old</small></div></div>
      <div className={styles.stat}><span className={styles.statIcon}><IconUsers /></span><div><span>Family members</span><strong>{!residentId ? "—" : family.isLoading ? "…" : family.isError ? "Unavailable" : family.rows.length}</strong><small>Linked to primary resident</small></div></div>
    </div><div className={styles.grid}><SectionCard title="Family members" variant="detail" icon={<IconUsers size={18} />} iconTone="pink" bodyClassName={styles.tableBody}>{familyTable}</SectionCard>
      <div className={styles.side}><SectionCard title="Household & residence" variant="detail" icon={<IconHome size={18} />} iconTone="pink"><div className={styles.household}><p><IconUser />{value(item.primaryResident)}</p><p><IconHome />Unit {value(item.unit)}</p><p><IconId />{value(item.relation)}</p>{residentHref && <Button component={Link} href={residentHref} variant="subtle" color="#b0163f">View Resident Details</Button>}</div></SectionCard></div></div></>
      : <SectionCard title="Family members" variant="detail" icon={<IconUsers size={18} />} iconTone="pink" bodyClassName={styles.tableBody}>{familyTable}</SectionCard>}
    <div className={styles.remove}><Button variant="subtle" color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleting(true)}>Remove Member</Button></div>
    <ConfirmDeleteModal opened={deleting} onClose={() => setDeleting(false)} onConfirm={() => remove.mutate(id, { onSuccess: () => router.push("/dashboard/residents/family") })} title="Remove family member?" message={`Remove ${value(item.name)} from family members?`} warning="This action cannot be undone." recordCode={item.code} recordName={item.name} confirmLabel="Remove Member" cancelLabel="Cancel" closeLabel="Close modal" loading={remove.isPending} />
  </div>;
}
