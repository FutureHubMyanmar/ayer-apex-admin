import { Prisma } from "@prisma/client";

export type TaskPhotoFlags = { id: string; started: boolean; finished: boolean };

// Fetch presence only for the authorized page, never the full photos.
export async function taskPhotoFlags(db: Prisma.TransactionClient, ids: string[]) {
  if (!ids.length) return new Map<string, TaskPhotoFlags>();
  const rows = await db.$queryRaw<TaskPhotoFlags[]>`
    SELECT id, "startPhoto" IS NOT NULL AS started, "completionPhoto" IS NOT NULL AS finished
    FROM "WorkOrder" WHERE id IN (${Prisma.join(ids)})`;
  return new Map(rows.map(row => [row.id, row]));
}

export function taskPhotoLinks(id: string, flags?: TaskPhotoFlags) {
  const path = "/api/mobile/staff/requests/" + encodeURIComponent(id) + "/photos/";
  const startPhoto = flags?.started ? path + "before_image" : null;
  const completionPhoto = flags?.finished ? path + "after_image" : null;
  return {
    starImage: startPhoto, startImage: startPhoto, completionImage: completionPhoto,
    startPhoto, completionPhoto, before_image: startPhoto, after_image: completionPhoto,
  };
}

export async function addTaskPhotoLinks(db: Prisma.TransactionClient, rows: { id: string }[]) {
  const flags = await taskPhotoFlags(db, rows.map(row => row.id));
  for (const row of rows) Object.assign(row, taskPhotoLinks(row.id, flags.get(row.id)));
}
