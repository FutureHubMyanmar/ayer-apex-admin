import { prisma } from "@/lib/prisma";
import { nativeId } from "@/lib/native-modules";
import { ModuleScreen } from "./configured-module-screen";

export async function NativeModulePage({
  resource,
  children,
}: {
  resource: string;
  children: React.ReactNode;
}) {
  const id = nativeId(resource);
  const config = await prisma.configuredModule.findUnique({
    where: { id },
    select: { published: true },
  });
  return config?.published ? (
    <ModuleScreen key={id} id={id} />
  ) : (
    <>{children}</>
  );
}
