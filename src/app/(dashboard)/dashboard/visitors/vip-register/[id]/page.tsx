import { redirect } from "next/navigation";

export default async function LegacyVipRequest(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  redirect(`/dashboard/visitors/vip-visitor/${encodeURIComponent(params.id)}`);
}
