import { Suspense } from "react";
import { ApprovalList } from "@/components/visitor/approval-list";

export default function VisitorApprovalPage() {
  return <Suspense fallback={<p role="status">Loading requests…</p>}><ApprovalList /></Suspense>;
}
