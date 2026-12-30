import { nativeResource } from "@/lib/native-modules";
import { nativeScope } from "@/lib/server/native-modules";
import { requireSession } from "@/lib/server/session";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { moduleActor, publishedModule } from "@/lib/server/configured-modules";
import { handle, HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const view = z
  .object({
    filter: z.string().max(500),
    columns: z.array(z.string().max(48)).max(60),
    sort: z.string().max(48),
    descending: z.boolean(),
  })
  .strict();

async function preference(id: string) {
  const source=nativeResource(id);
  if(source) await nativeScope(source,await requireSession());
  const actor = await moduleActor();
  const definition = await publishedModule(id);
  if (!definition.grants.some((g) => g.roleId === actor.roleId && g.action === "view"))
    throw new HttpError(403, "View denied");
  const keys = definition.fields
    .filter((f) => !f.readRoles.length || f.readRoles.includes(actor.roleId ?? ""))
    .map((f) => f.key);
  return { key: "module-view:" + id + ":" + actor.id, keys };
}
export const GET = handle(async (_req: Request, context: Ctx) => {
  const params = await context.params;
  const { key, keys } = await preference(params.id);
  const entry = await prisma.setting.findUnique({ where: { key } });
  const stored = view.safeParse(entry?.value);
  if (!stored.success) return Response.json(null);
  return Response.json({
    ...stored.data,
    columns: stored.data.columns.filter((k) => keys.includes(k)),
    sort: keys.includes(stored.data.sort) ? stored.data.sort : "",
  });
});
export const PUT = handle(async (request: Request, context: Ctx) => {
  const params = await context.params;
  const { key, keys } = await preference(params.id);
  const value = view.parse(await request.json());
  if (value.columns.some((k) => !keys.includes(k)) || (value.sort && !keys.includes(value.sort)))
    throw new HttpError(400, "Unknown view field");
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  return Response.json(value);
});
