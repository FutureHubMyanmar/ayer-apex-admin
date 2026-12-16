import { redirect } from "next/navigation";

export default function LegacyVipRequest({ params }: { params: { id: string } }) {
  redirect(`/dashboard/visitors/vip-visitor/${encodeURIComponent(params.id)}`);
}
