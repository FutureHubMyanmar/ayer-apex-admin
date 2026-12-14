import { Suspense } from "react";
import { ResourceRouteForm } from "@/components/crud/resource-route-form";

export default function CreateResourcePage() {
  return <Suspense fallback={<p>Loading…</p>}><ResourceRouteForm /></Suspense>;
}
