import { ResourceDetail } from "@/components/crud/resource-route-detail";

export default function DetailPage({ params }: { params: { id: string } }) {
  return <ResourceDetail resource="amenities" id={params.id} list="/dashboard/amenities" dedicated />;
}
