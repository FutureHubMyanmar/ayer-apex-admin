import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { handle, requireModuleSession, HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  await requireModuleSession("property");
  const file = await prisma.storedFile.findFirst({
    where: { id: params.id, panoramas: { some: {} } },
    select: { data: true, mimeType: true },
  });
  if (!file || !file.mimeType.startsWith("image/")) throw new HttpError(404, "Photo not found");
  const thumbnail = await sharp(file.data)
    .rotate().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
  return new Response(new Uint8Array(thumbnail), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
  });
});
