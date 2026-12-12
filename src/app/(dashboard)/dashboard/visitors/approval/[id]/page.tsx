import { ApprovalDetail } from "@/components/visitor/approval-detail";

export default function VisitorApprovalDetailPage({ params }: { params: { id: string } }) {
  return <ApprovalDetail id={params.id} />;
}
