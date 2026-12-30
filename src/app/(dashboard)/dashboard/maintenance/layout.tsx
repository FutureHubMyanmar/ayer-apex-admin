import { requireSession } from "@/lib/server/session";
import { notFound } from "next/navigation";
import { canReadServices } from "@/lib/service-permissions";
import { ServiceAccessProvider } from "@/components/maintenance/service-access";

export default async function MaintenanceLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (!canReadServices(session)) notFound();
  return <ServiceAccessProvider session={session}>{children}</ServiceAccessProvider>;
}
