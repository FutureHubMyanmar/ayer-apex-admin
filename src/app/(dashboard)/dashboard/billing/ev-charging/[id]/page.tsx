"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useQuery } from "@tanstack/react-query";
import { IconChargingPile, IconReceipt } from "@tabler/icons-react";
import { useParams } from "next/navigation";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import { RecordDetail } from "@/components/admin-ui/record-detail";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { DetailLoader } from "@/components/crud/detail-loader";

type Bill = { chargingNo: string; resident: boolean; vehicleNo: string; chargerNo: string; startTime: string; endTime: string | null; energy: number; amount: number; paymentMethod: string | null; status: string };

export default function EvChargingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: bill, isLoading, error, refetch } = useQuery({
    queryKey: ["ev-charging", id],
    queryFn: () => api<Bill>(`/api/ev-charging/${encodeURIComponent(id)}`),
    enabled: !!id,
    staleTime: 30_000,
  });
  const href = "/dashboard/billing/ev-charging";
  if (isLoading) return <DetailLoader />;
  if (!bill) return <RecordLoadPanel label="EV Charging Bill" list={href} error={error} retry={() => void refetch()} />;
  const minutes = bill.endTime ? appDayjs(bill.endTime).diff(appDayjs(bill.startTime), "minute") : null;
  const duration = minutes !== null && minutes >= 0 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : "—";
  return <RecordDetail title="EV Charging Details" subtitle={bill.chargingNo}
    breadcrumbs={[{ label: "Billing & Finance", href: "/dashboard/overview/billing" }, { label: "EV Charging Bills", href }, { label: bill.chargingNo }]}
    cards={[
      { label: "Energy Used", value: bill.energy.toFixed(2) + " kWh" },
      { label: "Total Amount", value: bill.amount.toLocaleString() + " MMK" },
      { label: "Duration", value: duration }, { label: "Status", value: bill.status },
    ]}>
    <SectionCard title="Session Information" variant="detail" iconTone="pink" icon={<IconChargingPile size={18} />}>
      <Fields entries={[
        ["Charging No.", bill.chargingNo], ["Resident", bill.resident ? "Yes" : "No"],
        ["Vehicle No.", bill.vehicleNo], ["Charger No.", bill.chargerNo],
        ["Start Time", appDayjs(bill.startTime).format("YYYY-MM-DD HH:mm")],
        ["End Time", bill.endTime ? appDayjs(bill.endTime).format("YYYY-MM-DD HH:mm") : "—"],
      ]} />
    </SectionCard>
    <SectionCard title="Billing Summary" variant="detail" iconTone="pink" icon={<IconReceipt size={18} />}>
      <Fields entries={[
        ["Average Cost per kWh", bill.energy > 0 ? (bill.amount / bill.energy).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " MMK / kWh" : "—"],
        ["Payment Method", bill.paymentMethod],
      ]} />
    </SectionCard>
  </RecordDetail>;
}
