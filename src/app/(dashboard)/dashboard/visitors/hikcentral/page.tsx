import { redirect } from "next/navigation";

export default function LegacyHikCentralPage() {
  redirect("/dashboard/settings/integrations/hikcentral");
}
