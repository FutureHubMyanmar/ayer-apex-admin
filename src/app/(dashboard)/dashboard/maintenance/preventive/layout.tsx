import { NativeModulePage } from "@/components/settings/native-module-page";
import { requireSession } from "@/lib/server/session";
import { canManageServices } from "@/lib/service-permissions";

export default async function ManagementLayout({ children }: { children: React.ReactNode }) {
  if (!canManageServices(await requireSession())) return <p>Service management permission required.</p>;
  return <NativeModulePage resource="preventive-tasks">{children}</NativeModulePage>;
}
