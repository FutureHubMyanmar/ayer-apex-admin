import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireAquaraAdmin } from "@/lib/server/aquara/matter-service";

export const GET = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  await requireAquaraAdmin();
  const logs = await prisma.aquaraCommandLog.findMany({
    where: { hubId: params.id }, include: { device: { select: { name: true } } }, orderBy: { executedAt: "desc" }, take: 100,
  });
  return Response.json({ logs });
});
