import { DeliveryDetail } from "@/components/visitor/delivery-detail";

export default async function DeliveryLogsDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <DeliveryDetail id={params.id} />;
}
