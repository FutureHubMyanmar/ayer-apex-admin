import path from "node:path";

export type RecognitionSource = "face" | "alpr";

export function visitorNameFromImage(fileName?: string | null, displayName?: string | null) {
  const separator = fileName?.indexOf("_") ?? -1;
  const prefix = separator > 0 ? fileName?.slice(0, separator).trim() : null;
  return prefix || displayName?.trim() || null;
}

export function recognitionKey(source: RecognitionSource, event: unknown) {
  if (!event || typeof event !== "object") return null;
  const field = source === "face" ? "personId" : "plateNumber";
  const value = (event as Record<string, unknown>)[field];
  if (typeof value !== "string" || !value.trim()) return null;
  return source === "alpr"
    ? { type: "ALPR" as const, identifier: value.trim().toUpperCase() }
    : { type: "FACE" as const, identifier: value.trim() };
}

export function parkingPlate(fileName?: string | null) {
  return fileName?.replace(/\.[^.]+$/, "").split("_")[0].trim() ?? "";
}

export function isVipParkingImage(filePath?: string | null) {
  if (!filePath) return false;
  const normalize = (value: string) => value.replaceAll("\\", "/").toLowerCase();
  // The importer stores the original absolute path, including for older captures.
  const folder = path.posix.dirname(normalize(filePath));
  const configuredFolder = process.env.VIP_LPR_IMAGE_VIP_FOLDER?.trim();
  return folder.endsWith("/lpr/vip") ||
    (!!configuredFolder && folder === normalize(path.resolve(configuredFolder)).replace(/\/+$/, ""));
}
