import { Suspense } from "react";
import { ResourceRouteDetail } from "@/components/crud/resource-route-detail";

export default function ResourceDetailPage() {
  return <Suspense fallback={<p>Loading…</p>}><ResourceRouteDetail /></Suspense>;
}
