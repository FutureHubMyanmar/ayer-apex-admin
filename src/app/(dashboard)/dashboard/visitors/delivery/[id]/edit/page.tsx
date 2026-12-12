import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { DeliveryEdit } from "@/components/visitor/delivery-form";
import { authOptions } from "@/lib/auth";

export default async function EditDeliveryPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <DeliveryEdit userId={session.user.id} id={params.id} />;
}
