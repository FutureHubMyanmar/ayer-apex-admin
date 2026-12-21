"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@mantine/core";
import { IconCalendarEvent } from "@tabler/icons-react";
import { RecordDetail } from "@/components/admin-ui/record-detail";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { DetailLoader } from "@/components/crud/detail-loader";
import { api } from "@/lib/client/api";
import type { BookingBill } from "../page";

const href = "/dashboard/billing/booking-bills";

export default function BookingBillDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["booking-bills", id],
    queryFn: () => api<{ rows: BookingBill[] }>("/api/billing/booking-bills?id=" + encodeURIComponent(id)),
  });
  if (isLoading) return <DetailLoader />;
  const bill = data?.rows[0];
  if (!bill?.billCode) return <div role="alert">
    Could not load booking bill.
    <Button variant="subtle" onClick={() => void refetch()}>Try again</Button>
    <Button component={Link} href={href} variant="subtle">Back to Booking Bills</Button>
  </div>;
  return <RecordDetail title="Booking Bill Details" subtitle={bill.billCode}
    breadcrumbs={[{ label: "Billing & Finance", href: "/dashboard/overview/billing" }, { label: "Booking Bills", href }, { label: bill.billCode }]}
    actions={<Button onClick={() => window.print()}>Print bill</Button>}
    cards={[
      { label: "Booking No.", value: bill.code },
      { label: "Total Amount", value: bill.amount },
      { label: "Issued At", value: bill.issuedAt },
      { label: "Booking Status", value: bill.status },
    ]}>
    <SectionCard title="Booking Information" variant="detail" iconTone="pink" icon={<IconCalendarEvent size={18} />}>
      <Fields entries={[
        ["Bill No.", bill.billCode], ["Resident", bill.resident], ["Unit", bill.unit],
        ["Facility", bill.kind], ["Start", bill.startAt], ["End", bill.endAt],
        ["Duration", bill.duration], ["Price per hour", bill.hourlyRate], ["Total amount", bill.amount],
        ["Invoice", bill.invoice ? <Link href={`/dashboard/billing/invoice/${bill.invoice.id}`}>{bill.invoice.code}</Link> : "Not invoiced"],
      ]} />
    </SectionCard>
  </RecordDetail>;
}
