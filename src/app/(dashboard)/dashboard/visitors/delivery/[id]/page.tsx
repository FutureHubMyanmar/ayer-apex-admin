import { DeliveryDetail } from "@/components/visitor/delivery-detail";

export default function DeliveryLogsDetailPage({ params }: { params: { id: string } }) {
  return <DeliveryDetail id={params.id} />;
}
