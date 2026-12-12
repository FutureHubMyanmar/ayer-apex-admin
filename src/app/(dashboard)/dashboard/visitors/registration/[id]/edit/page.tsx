import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { VisitorPassEdit } from "@/components/visitor/visitor-pass-edit";
import { authOptions } from "@/lib/auth";

export default async function EditVisitorPassPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <VisitorPassEdit userId={session.user.id} id={params.id} />;
}
