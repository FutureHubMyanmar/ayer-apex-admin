import { ResourceDetail } from "@/components/crud/resource-route-detail";

export default async function DetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <ResourceDetail resource="unit-types" id={params.id} list="/dashboard/master-setting/unit-types" dedicated />;
}
