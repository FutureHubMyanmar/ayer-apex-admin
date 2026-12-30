import { requireModulePage } from "@/lib/server/module-page-access";
import { resources } from "@/lib/server/resources";

export default async function ResourceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ resource: string }> }) {
  await requireModulePage(resources[(await params).resource]?.permission);
  return children;
}
