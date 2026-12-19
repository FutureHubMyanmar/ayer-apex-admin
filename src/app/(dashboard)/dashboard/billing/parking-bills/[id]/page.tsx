"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@mantine/core";
import { IconCar, IconReceipt } from "@tabler/icons-react";
import { RecordDetail } from "@/components/admin-ui/record-detail";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { DetailLoader } from "@/components/crud/detail-loader";
import { api } from "@/lib/client/api";
import type { ParkingBill } from "../page";

const href = "/dashboard/billing/parking-bills";

export default function ParkingBillDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["parking-bills", id],
    queryFn: () => api<{ rows: ParkingBill[] }>("/api/billing/parking-bills?id=" + encodeURIComponent(id)),
  });
  if (isLoading) return <DetailLoader />;
  const bill = data?.rows[0];
  if (!bill) return <div role="alert">
    Could not load parking bill.
    <Button variant="subtle" onClick={() => void refetch()}>Try again</Button>
    <Button component={Link} href={href} variant="subtle">Back to Parking Bills</Button>
  </div>;
  return <RecordDetail title="Parking Bill Details" subtitle={bill.code}
    breadcrumbs={[{ label: "Billing & Finance", href: "/dashboard/overview/billing" }, { label: "Parking Bills", href }, { label: bill.code }]}
    cards={[
      { label: "Vehicle No.", value: bill.plateNumber ?? "-" },
      { label: "Total Amount", value: bill.amount },
      { label: "Recorded At", value: bill.date },
      { label: "Status", value: bill.status },
    ]}>
    <SectionCard title="Parking Information" variant="detail" iconTone="pink" icon={<IconCar size={18} />}>
      <Fields entries={[
        ["Vehicle No.", bill.plateNumber], ["Vehicle Type", bill.vehicleType], ["Owner", bill.owner],
        ["Unit", bill.unit], ["Parking Slot", bill.slot], ["Arrival Time", bill.arrivedAt],
      ]} />
    </SectionCard>
    <SectionCard title="Billing Summary" variant="detail" iconTone="pink" icon={<IconReceipt size={18} />}>
      <Fields entries={[
        ["Bill No.", bill.code], ["Parking Amount", bill.amount], ["Recorded By", bill.recordedBy],
        ["Parking Task", bill.taskCode], ["Visitor Request", bill.requestCode],
      ]} />
    </SectionCard>
  </RecordDetail>;
}
