import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const GET = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireSession();
  const permissions = session.user.permissions ?? [];
  const file = await prisma.storedFile.findFirst({ where: {
    id: params.id,
    OR: [
      ...(permissions.includes("documents") ? [{ documents: { some: {} } }] : []),
      ...(permissions.includes("billing") ? [{ payments: { some: {} } }] : []),
      ...(permissions.includes("property") ? [
        { buildings: { some: {} } }, { panoramas: { some: {} } },
        { unitInteriors: { some: {} } }, { isUnitInteriorModel: true },
      ] : []),
    ],
  } });
  if (!file) throw new HttpError(404, "File not found");
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      "Content-Disposition": `${new URL(req.url).searchParams.get("download") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": "private, no-store",
    },
  });
});
