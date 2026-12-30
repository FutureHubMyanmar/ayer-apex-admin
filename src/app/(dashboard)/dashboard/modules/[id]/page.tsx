import { ModuleScreen } from "@/components/settings/configured-module-screen";

import { nativeResource } from "@/lib/native-modules";
import { requireModulePage } from "@/lib/server/module-page-access";
import { resources } from "@/lib/server/resources";

export default async function ModulePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const resource = nativeResource(params.id);
  if (resource) await requireModulePage(resources[resource]?.permission);
  return <ModuleScreen key={params.id} id={params.id} />;
}
