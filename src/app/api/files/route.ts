import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";

// Large enough for detailed 3D models (.glb) and high-resolution 360° photos
const MAX_BYTES = 200 * 1024 * 1024;

export const POST = handle(async (req: Request) => {
  const session = await requireSession();
  if (!["property", "documents", "billing"].some(p => session.user.permissions?.includes(p))) {
    throw new HttpError(403, "File upload permission required");
  }
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file uploaded");
  if (file.size > MAX_BYTES) throw new HttpError(413, "File is larger than 200 MB");

  const stored = await prisma.storedFile.create({
    data: {
      name: file.name,
      mimeType: file.type || (file.name.toLowerCase().endsWith(".glb") ? "model/gltf-binary" : "application/octet-stream"),
      size: file.size,
      data: Buffer.from(await file.arrayBuffer()),
    },
    select: { id: true, name: true, size: true, mimeType: true },
  });
  return NextResponse.json(stored, { status: 201 });
});
