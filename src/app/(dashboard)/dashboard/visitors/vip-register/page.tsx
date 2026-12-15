import { redirect } from "next/navigation";

export default function LegacyVipRequests() {
  redirect("/dashboard/visitors/vip-visitor");
}
