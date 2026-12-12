import type { Row, Tx } from "./types";

/** Cleans up unused attachments while retaining the reusable apartment model library. */
export async function deleteFileIfUnused(tx: Tx, fileId?: string | null) {
  if (!fileId) return;
  const [buildings, documents, panoramas] = await Promise.all([
    tx.building.count({ where: { modelFileId: fileId } }),
    tx.document.count({ where: { fileId } }),
    tx.panorama.count({ where: { fileId } }),
  ]);
  if (buildings + documents + panoramas === 0) {
    await tx.storedFile.deleteMany({ where: { id: fileId, isUnitInteriorModel: false } });
  }
}

/** afterWrite hook: clean up the previous file when `field` was changed or the record deleted. */
export const cleanupReplacedFile =
  (field: string) =>
  async (tx: Tx, record: Row | null, before?: Row | null) => {
    const old = before?.[field];
    if (old && old !== record?.[field]) await deleteFileIfUnused(tx, old);
  };
