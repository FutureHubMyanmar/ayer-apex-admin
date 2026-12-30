import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { DeliveryEdit } from "@/components/visitor/delivery-form";
import { authOptions } from "@/lib/auth";

export default async function EditDeliveryPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.active || !session.user.id) redirect("/login");
  return <DeliveryEdit userId={session.user.id} id={params.id} />;
}
