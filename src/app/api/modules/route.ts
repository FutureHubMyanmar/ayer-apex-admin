import { nativeResource, nativeSources } from "@/lib/native-modules";
import { prisma } from "@/lib/prisma";
import { moduleDefinition } from "@/lib/configured-modules";
import { moduleActor } from "@/lib/server/configured-modules";
import { handle } from "@/lib/server/session";
export const dynamic = "force-dynamic";
export const GET = handle(async (request: Request) => {
  const actor = await moduleActor();
  const entries = await prisma.configuredModule.findMany({
    select: { id: true, published: true },
    orderBy: { id: "asc" },
  });
  const links: {id:string;name:string;parentId?:string}[] = [];
  const hiddenPaths: string[] = [];
  for (const {id,published} of entries) {
    if (!published) continue;
    const definition = moduleDefinition.parse(published);
    const available = definition.enabled && definition.grants.some(g =>
      g.roleId === actor.roleId && (g.action === "view" || g.action === "create"));
    const source = nativeResource(id);
    if (source) {
      if (!available) hiddenPaths.push(nativeSources[source].path);
    } else if (available) links.push({id,name:definition.name,parentId:definition.parentId});
  }
  const visibleIds = new Set(links.map(link=>link.id));
  const navigation = links.map(({id,name,parentId})=>({id,name,...(parentId && visibleIds.has(parentId) && {parentId})}));
  if (!new URL(request.url).searchParams.has("navigation")) {
    return Response.json(links.map(({ id, name }) => ({ id, name })));
  }
  const info = await prisma.setting.findUnique({ where: { key: "condo-info" }, select: { value: true } });
  const name = (info?.value as { condoName?: unknown } | null)?.condoName;
  return Response.json({ links: navigation, hiddenPaths, propertyName: typeof name === "string" ? name.trim() : undefined });
});
