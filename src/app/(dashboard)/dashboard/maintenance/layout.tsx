import { requireSession } from "@/lib/server/session";
import { canReadServices } from "@/lib/service-permissions";
import { ServiceAccessProvider } from "@/components/maintenance/service-access";

export default async function MaintenanceLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (!canReadServices(session)) return <p>You do not have permission to access service management.</p>;
  return <ServiceAccessProvider session={session}>{children}</ServiceAccessProvider>;
}
