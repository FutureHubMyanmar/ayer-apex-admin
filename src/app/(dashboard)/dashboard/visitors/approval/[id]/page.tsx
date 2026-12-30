import { ApprovalDetail } from "@/components/visitor/approval-detail";

export default async function VisitorApprovalDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return <ApprovalDetail id={params.id} />;
}
