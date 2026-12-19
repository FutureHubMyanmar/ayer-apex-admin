import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "@/lib/server/session";

export type ServicePhotoStage = "start" | "done";

const PHOTO_DIR = path.join(process.cwd(), "uploads", "service-photos");

function safeId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "");
}

function photoPath(requestId: string, stage: ServicePhotoStage) {
  return path.join(PHOTO_DIR, `${safeId(requestId)}_${stage}.jpg`);
}

export async function saveServicePhoto(
  requestId: string,
  stage: ServicePhotoStage,
  photoBase64: string,
) {
  const cleaned = photoBase64
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "")
    .trim();
  if (!cleaned) return null;
  const buf = Buffer.from(cleaned, "base64");
  if (!buf.length) throw new HttpError(400, "Invalid photo data");
  if (buf.length > 8 * 1024 * 1024) {
    throw new HttpError(400, "Photo must be under 8 MB");
  }
  await mkdir(PHOTO_DIR, { recursive: true });
  const filePath = photoPath(requestId, stage);
  await writeFile(filePath, buf);
  return `/api/mobile/service-photos/${encodeURIComponent(requestId)}/${stage}`;
}

async function exists(filePath: string) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function getServicePhotoUrls(requestId: string) {
  const [hasStart, hasDone] = await Promise.all([
    exists(photoPath(requestId, "start")),
    exists(photoPath(requestId, "done")),
  ]);
  const encoded = encodeURIComponent(requestId);
  return {
    startPhoto: hasStart ? `/api/mobile/service-photos/${encoded}/start` : null,
    completionPhoto: hasDone ? `/api/mobile/service-photos/${encoded}/done` : null,
  };
}

export async function readServicePhoto(
  requestId: string,
  stage: ServicePhotoStage,
) {
  return readFile(photoPath(requestId, stage)).catch(() => null);
}
