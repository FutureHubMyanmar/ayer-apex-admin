import { Suspense } from "react";
import { ResourceRouteForm } from "@/components/crud/resource-route-form";

export default function EditResourcePage() {
  return <Suspense fallback={<p>Loading…</p>}><ResourceRouteForm edit /></Suspense>;
}
