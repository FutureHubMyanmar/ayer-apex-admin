import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { DeliveryForm } from "@/components/visitor/delivery-form";
import { authOptions } from "@/lib/auth";

export default async function CreateDeliveryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <DeliveryForm userId={session.user.id} />;
}
