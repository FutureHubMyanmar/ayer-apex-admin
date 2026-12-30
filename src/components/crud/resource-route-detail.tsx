"use client";

import { ApprovalWorkflow } from "@/components/crud/approval-workflow";
import { useRecordActions } from "./record-actions";
import { useTranslation } from "@/hooks/useTranslation";
import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { resourceListHref } from "./resource-list-href";
import { masterValueEntries } from "@/lib/master-field-context";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, Image } from "@mantine/core";
import { IconEdit, IconInfoCircle, IconListDetails } from "@tabler/icons-react";
import { useParams, useSearchParams } from "next/navigation";
import { forms } from "@/lib/client/fields";
import { useResourceItem, type ResourceRow } from "@/lib/client/use-resource";
import { DetailPanels } from "@/components/admin-ui/detail-panels";
import { Fields, PropertyLink, RelatedRecords } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { BookFacilityButton, bookingScreenFor } from "./book-facility-button";
import { DetailLoader } from "./detail-loader";
import { VisitorDetailLayout } from "./visitor-detail-layout";
import { HIDDEN, label, renderValue } from "./record-view-modal";
import { isAmenityBookingResource } from "@/lib/amenity-calendar";
import { BookingStatusBadge } from "./booking-status";
import { RoleModulePermissions } from "./role-module-permissions";

const names: Record<string, string> = {
  "access-logs": "Access Log", attendance: "Attendance", shifts: "Shift",
  "unit-types": "Unit Type", amenities: "Amenity", feedback: "Feedback",
};
const labels: Record<string, string> = {
  role: "Role", dept: "Department", ipAddress: "IP address", fileName: "File name",
  isOffice: "Office", isServiceApartment: "Service apartment", users: "Assigned users",
};
const highlights: Record<string, string[]> = {
  amenities: ["capacity", "type", "status"], attendance: ["date", "checkIn", "checkOut", "status"],
  shifts: ["date", "shiftTime", "status"], documents: ["documentType", "size", "status"],
  users: ["role", "lastLogin", "status"], roles: ["users", "permissions", "status"],
  "access-logs": ["user", "timestamp", "status"], "unit-types": ["units", "rooms", "size", "price"],
  "payment-methods": ["type", "status"], "utility-bill-types": ["unit", "rate", "status"],
  "request-types": ["category", "status"], announcements: ["priority", "date", "status"],
  notices: ["audience", "expiresAt", "status"], broadcasts: ["channel", "audience", "status"],
  feedback: ["unit", "date", "status"],
};
const resourcesWithCardIcons = new Set(["amenities", "documents", "announcements", "notices", "broadcasts", "feedback"]);

type Relation = { resource: string; title: string; filter: string; fields: string[]; path?: string };
const relations: Record<string, Relation> = {
  "unit-types": { resource: "units", title: "Units", filter: "unitTypeId", fields: ["building", "floor", "status"], path: "units" },
  "staff-types": { resource: "staff", title: "Employees", filter: "staffTypeId", fields: ["name", "dept", "status"], path: "staff/list" },
  "resident-types": { resource: "residents", title: "Residents", filter: "residentTypeId", fields: ["name", "unit", "status"], path: "residents/directory" },
  "document-types": { resource: "documents", title: "Documents", filter: "documentTypeId", fields: ["name", "date", "status"] },
  "payment-methods": { resource: "payments", title: "Payments", filter: "paymentMethodId", fields: ["date", "amount", "status"], path: "billing/payments" },
  "utility-bill-types": { resource: "utility-bills", title: "Utility bills", filter: "typeId", fields: ["unit", "month", "amount", "status"], path: "billing/utilities" },
  roles: { resource: "users", title: "Users", filter: "roleId", fields: ["name", "email", "status"] },
};

function recordUrl(resource: string, id: string, list: string) {
  return `/dashboard/resource-form/${encodeURIComponent(resource)}/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(list)}`;
}

function relatedPanel(relation: Relation, value: string, back: string) {
  const { resource, title, fields, path, filter } = relation;
  const booking = isAmenityBookingResource(resource);
  return { id: resource, label: title, content: <RelatedRecords resource={resource} filters={{ [filter]: value }}
    title={title} icon={<IconListDetails size={18} />}
    note={filter === "room" ? "Bookings matching this room name and booking category." : undefined}
    columns={[
      ["code", "Code", row => <Link href={path ? `/dashboard/${path}/${encodeURIComponent(row.id)}` : recordUrl(resource, row.id, back)}>{row.code}</Link>],
      ...fields.map((key): [string, string, ((row: ResourceRow) => ReactNode)?] => [
        key, labels[key] ?? label(key),
        booking && key === "status" ? row => <BookingStatusBadge status={row.status} /> : undefined,
      ]),
    ]} /> };
}

function fieldValue(key: string, row: ResourceRow, resource: string, back: string) {
  const raw = row._raw;
  if (key === "status" && isAmenityBookingResource(resource)) return <BookingStatusBadge status={row.status} />;
  if (key === "resident") return <PropertyLink resource="residents/directory" id={raw.residentId} label={row.resident} />;
  if (key === "unit" && raw.unitId) return <PropertyLink resource="units" id={raw.unitId} label={row.unit} />;
  if (key === "name" && raw.staffId) return <PropertyLink resource="staff/list" id={raw.staffId} label={row.name} />;
  if (key === "role" && resource === "users" && raw.roleId) return <Link href={recordUrl("roles", raw.roleId, back)}>{row.role}</Link>;
  if (key === "documentType" && raw.documentTypeId) return <Link href={recordUrl("document-types", raw.documentTypeId, back)}>{row.documentType}</Link>;
  if (key === "fileName" && row.fileUrl) return <a href={row.fileUrl} target="_blank" rel="noreferrer">{row.fileName}</a>;
  return <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{renderValue(row[key])}</span>;
}

export function ResourceRouteDetail() {
  const { resource, id } = useParams<{ resource: string; id: string }>();
  const params = useSearchParams();
  const requested = params.get("returnTo");
  const list = requested?.startsWith("/dashboard/") ? requested : "/dashboard";
  return <ResourceDetail resource={resource} id={id} list={list} readOnly={params.get("readonly") === "1"} />;
}

export function ResourceDetail({ resource, id, list, readOnly, dedicated }: {
  resource: string; id: string; list: string; readOnly?: boolean; dedicated?: boolean;
}) {
  const item = useResourceItem(resource, id);
  const { update, busy } = useRecordActions(resource, id);
  const mm = useTranslation().lang === "mm";
  const row = item.data;
  if (item.isLoading) return <DetailLoader />;

  const title = names[resource] ?? forms[resource]?.title ?? "Record";
  if (!row || item.isError) return <RecordLoadPanel label={title} error={item.error} list={dedicated ? list : resourceListHref(resource, list)} retry={() => void item.refetch()} />;
  const back = dedicated ? list + "/" + encodeURIComponent(id) : recordUrl(resource, id, list);
  const editLink = `/dashboard/resource-form/${encodeURIComponent(resource)}/${encodeURIComponent(id)}/edit?returnTo=${encodeURIComponent(back)}`;
  const booking = resource.endsWith("-bookings");
  const showCardIcons = booking || resourcesWithCardIcons.has(resource);
  const relation = relations[resource];
  const panels = relation ? [relatedPanel(relation, row.id, back)] : [];
  if (resource === "amenities" && row.title) {
    panels.push(relatedPanel({ resource: bookingScreenFor(row.title, row.icon) + "-bookings",
      title: "Bookings", filter: "room", fields: ["resident", "unit", "datetime", "status"] }, row.title, back));
  }
  const keys = booking ? ["date", "session", "guests", "status"] : highlights[resource] ?? ["code", "count", "status"];
  const caption = (key: string) => key === "count" ? relation?.title ?? "Count" : labels[key] ?? label(key);
  const skip = new Set([...HIDDEN, "fileUrl", "image", "logo", ...(booking ? ["organizer", "datetime", "eventDate"] : []),
    ...(resource === "roles" ? ["permissions"] : []),
    ...(resource === "shifts" || resource === "attendance" ? ["time"] : []),
    ...(booking && resource !== "gym-bookings" ? ["trainer"] : [])]);
  const image = resource === "amenities" ? row.image : resource === "payment-methods" ? row.logo : null;
  return <VisitorDetailLayout>
    <DetailPanels key={back} title={row.title || row.subject || row.name || title + " Details"}
      subtitle={[title, row.code].filter(Boolean).join(" · ")}
      breadcrumbs={[{ label: title, href: list }, { label: row.code || "Details" }]}
      actions={<>
        {!readOnly && booking && row.status === "Pending" &&
          <Button data-page-action="approve" data-action-resource={resource} loading={busy === "Approved"}
            onClick={() => update({ status: "Approved" })}>{mm ? "အတည်ပြုရန်" : "Approve booking"}</Button>}
        {!readOnly && booking && ["Pending", "Approved"].includes(row.status) &&
          <Button data-page-action="reject" data-action-resource={resource} color="red" variant="outline" loading={busy === "Cancelled"}
            onClick={() => update({ status: "Cancelled" }, { confirm: mm ? "ဤကြိုတင်မှာယူမှုကို ပယ်ဖျက်မလား။" : "Cancel this booking?" })}>
            {mm ? "ကြိုတင်မှာယူမှု ပယ်ဖျက်ရန်" : "Cancel booking"}
          </Button>}
        {resource === "amenities" && <BookFacilityButton name={row.title} icon={row.icon}>Book facility</BookFacilityButton>}
        {!readOnly && resource !== "access-logs" && !!forms[resource]?.fields.length &&
          <Button data-page-action="edit" component={Link} href={editLink} color="apex" variant="light" leftSection={<IconEdit size={16} />}>Edit {title}</Button>}
      </>}
      cards={keys.filter(key => row[key] != null).map(key => ({ metric: showCardIcons ? key : undefined, label: caption(key),
        value: booking && key === "status" ? <BookingStatusBadge status={row.status} />
          : Array.isArray(row[key]) ? row[key].length : renderValue(row[key]) }))}
      panels={panels}>
      <ApprovalWorkflow resource={resource} status={row.status} approvedAt={row.approvedAt} wasApproved={row._raw.wasApproved === true} />
      <SectionCard title={title + " Information"} variant="detail" iconTone="pink" icon={<IconInfoCircle size={18} />}>
        {image && <Image src={image} alt={row.title || row.name} h={resource === "amenities" ? 240 : 64} fit="contain" mb="md" />}
        <Fields entries={[...Object.keys(row).filter(key => !skip.has(key) && row[key] !== undefined)
          .map((key): [string, ReactNode] => [caption(key), fieldValue(key, row, resource, back)]), ...masterValueEntries(row._raw.masterValues)]} />
      </SectionCard>
      {resource === "roles" && <RoleModulePermissions role={row.name} hidden={row._raw.hiddenSidebar} value={Array.isArray(row.permissions) ? row.permissions : []} />}
    </DetailPanels>
  </VisitorDetailLayout>;
}
