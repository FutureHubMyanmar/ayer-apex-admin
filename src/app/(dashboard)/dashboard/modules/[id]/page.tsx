import { ModuleScreen } from "@/components/settings/configured-module-screen";

export default function ModulePage({params}:{params:{id:string}}) {
  return <ModuleScreen key={params.id} id={params.id} />;
}
