import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { ApprovalEdit } from "@/components/visitor/approval-form";
import { authOptions } from "@/lib/auth";

export default async function EditApprovalPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <ApprovalEdit userId={session.user.id} id={params.id} />;
}
