import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { AquaraSetup } from "@/components/aquara/aquara-setup";
import { authOptions } from "@/lib/auth";
import { canManageAquara } from "@/lib/aquara-permissions";

export default async function DeviceSettingsPage(props: { params: Promise<{ id: string; deviceId: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user.active) redirect("/login");
  if (!canManageAquara(session.user)) redirect("/dashboard");
  return <AquaraSetup devicePage={{ hubId: params.id, deviceId: params.deviceId }} />;
}
