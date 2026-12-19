import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/prisma";

type Photo = { requestId: string; path: string; imageBase64: string | null };

export async function vipPhoto(image: Photo, db = prisma) {
  if (image.imageBase64) return image.imageBase64;
  if (image.path.startsWith("demo://") || !/\.(png|jpe?g)$/i.test(image.path)) return null;
  const bytes = await readFile(image.path).catch(() => null);
  if (!bytes?.length) return null;
  const imageBase64 = bytes.toString("base64");
  // A mobile upload can replace this photo while the network read is in progress.
  await db.visitorImageImport.updateMany({
    where: { requestId: image.requestId, path: image.path, imageBase64: null },
    data: { imageBase64 },
  }).catch(() => console.warn("Could not cache VIP photo", image.requestId));
  return imageBase64;
}
