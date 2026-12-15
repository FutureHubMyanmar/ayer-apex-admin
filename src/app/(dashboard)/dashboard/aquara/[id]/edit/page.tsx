import { HubFormPage } from "@/components/aquara/hub-form-page";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canManageAquara } from "@/lib/aquara-permissions";

export default async function EditHubPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  if (!canManageAquara(session.user)) redirect("/dashboard");
  return <HubFormPage edit />;
}
