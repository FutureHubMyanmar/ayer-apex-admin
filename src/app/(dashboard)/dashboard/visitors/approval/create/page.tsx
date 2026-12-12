import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { ApprovalForm } from "@/components/visitor/approval-form";
import { authOptions } from "@/lib/auth";

export default async function CreateApprovalPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <ApprovalForm userId={session.user.id} />;
}
