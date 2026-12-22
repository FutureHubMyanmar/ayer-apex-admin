import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/server/session";
import type { TaskPhotoFlags } from "./task-photo-links";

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

export async function getServicePhotoUrls(
  requestId: string,
  tasks: { id: string; code: string }[],
  flags: ReadonlyMap<string, TaskPhotoFlags>,
) {
  const base = `/api/mobile/service-photos/${encodeURIComponent(requestId)}`;
  const workPhotos = tasks.flatMap(task => {
    const photo = flags.get(task.id);
    if (!photo?.started && !photo?.finished) return [];
    const query = `?taskId=${encodeURIComponent(task.id)}`;
    return [{
      code: task.code,
      startPhoto: photo.started ? `${base}/start${query}` : null,
      completionPhoto: photo.finished ? `${base}/done${query}` : null,
    }];
  });
  const latest = [...workPhotos].reverse();
  const start = latest.find(photo => photo.startPhoto)?.startPhoto;
  const done = latest.find(photo => photo.completionPhoto)?.completionPhoto;
  const [hasStart, hasDone] = await Promise.all([
    !start && exists(photoPath(requestId, "start")),
    !done && exists(photoPath(requestId, "done")),
  ]);
  return {
    startPhoto: start ?? (hasStart ? `${base}/start` : null),
    completionPhoto: done ?? (hasDone ? `${base}/done` : null),
    workPhotos,
  };
}

export async function readServicePhoto(
  requestId: string,
  stage: ServicePhotoStage,
) {
  return readFile(photoPath(requestId, stage)).catch(() => null);
}

export async function readServiceTaskPhoto(requestId: string, taskId: string, stage: ServicePhotoStage) {
  const [photo] = await prisma.$queryRaw<{ data: Buffer | null }[]>`
    SELECT CASE WHEN ${stage} = 'start' THEN "startPhoto" ELSE "completionPhoto" END AS data
    FROM "WorkOrder" WHERE id = ${taskId} AND "requestId" = ${requestId}`;
  return photo?.data ?? null;
}
