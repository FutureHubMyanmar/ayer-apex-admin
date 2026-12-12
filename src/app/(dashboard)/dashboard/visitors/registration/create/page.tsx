import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { VisitorPassCreate } from "@/components/visitor/visitor-pass-create";
import { authOptions } from "@/lib/auth";

export default async function CreateVisitorPassPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <VisitorPassCreate userId={session.user.id} />;
}
