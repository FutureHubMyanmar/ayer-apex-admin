import { ResourceDetail } from "@/components/crud/resource-route-detail";

export default function DetailPage({ params }: { params: { id: string } }) {
  return <ResourceDetail resource="unit-types" id={params.id} list="/dashboard/master-setting/unit-types" dedicated />;
}
