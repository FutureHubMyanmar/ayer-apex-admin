import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const GET = handle(async (req: Request, { params }: { params: { id: string } }) => {
  await requireSession();
  const file = await prisma.storedFile.findUnique({ where: { id: params.id } });
  if (!file) throw new HttpError(404, "File not found");
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      "Content-Disposition": `${new URL(req.url).searchParams.get("download") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
});
