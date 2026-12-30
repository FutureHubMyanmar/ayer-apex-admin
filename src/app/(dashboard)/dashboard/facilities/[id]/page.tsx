"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@mantine/core";
import { IconBuildingCommunity, IconCalendarEvent } from "@tabler/icons-react";
import { DetailLoader } from "@/components/crud/detail-loader";
import { BookFacilityButton, bookingScreenFor } from "@/components/crud/book-facility-button";
import { Fields, PropertyDetail, RelatedRecords, text } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { useResourceItem, useResourceList } from "@/lib/client/use-resource";

export default function FacilityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState("overview");
  const { data: item, isLoading, refetch, error } = useResourceItem("facilities", id);
  // Bookings store a room name, not a facility ID. Never combine duplicate names.
  const matches = useResourceList("facilities", { name: item?.name, take: "2" }, tab === "bookings" && !!item?.name);
  if (isLoading) return <DetailLoader />;
  if (!item) return <RecordLoadPanel label="Facility" list="/dashboard/facilities" error={error} retry={() => void refetch()} />;

  return <PropertyDetail resource="facilities" item={item} label={item.name}
    subtitle={`${item.name} · ${item.code} · ${text(item.location)}`}
    actions={<BookFacilityButton name={item.name} leftSection={<IconCalendarEvent size={16} />}>Book Facility</BookFacilityButton>}
    cards={[
      { label: "Status", value: item.status },
      { label: "Capacity", value: text(item._raw.capacity), description: "People" },
      { label: "Opening Time", value: text(item.openingTime) },
      { label: "Closing Time", value: text(item.closeTime) },
    ]}
    tab={tab} onChange={setTab} tabs={[{ id: "overview", label: "Overview" }, { id: "bookings", label: "Booking History" }]}>
    {tab === "overview" ? <SectionCard title="Facility Information" variant="detail" icon={<IconBuildingCommunity size={18} />}>
      <Fields entries={[["Facility Name", item.name], ["Facility Code", item.code], ["Location", item.location], ["Remarks", item.remark]]} />
    </SectionCard> : matches.isLoading ? <p>Loading bookings…</p> : matches.isError
      ? <p role="alert">Unable to check the facility name. <Button variant="subtle" onClick={() => void matches.refetch()}>Try again</Button></p>
      : matches.rows.length !== 1 || matches.rows[0].id !== id
        ? <p role="status">A unique facility name is required to identify bookings.</p>
        : <RelatedRecords resource={bookingScreenFor(item.name) + "-bookings"} filters={{ room: item.name }}
          title="Booking History" icon={<IconCalendarEvent size={18} />}
          columns={[["code", "Booking"], ["date", "Date"], ["session", "Time"], ["resident", "Resident"],
            ["unit", "Unit"], ["guests", "Guests"], ["status", "Status"]]}
          note="Only bookings saved with this exact facility name are shown." />}
  </PropertyDetail>;
}
