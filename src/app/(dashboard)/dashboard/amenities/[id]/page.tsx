import { ResourceDetail } from "@/components/crud/resource-route-detail";

export default async function DetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <ResourceDetail resource="amenities" id={params.id} list="/dashboard/amenities" dedicated />;
}
