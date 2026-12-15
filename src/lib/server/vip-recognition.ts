export type RecognitionSource = "face" | "alpr";

export function recognitionKey(source: RecognitionSource, event: unknown) {
  if (!event || typeof event !== "object") return null;
  const field = source === "face" ? "personId" : "plateNumber";
  const value = (event as Record<string, unknown>)[field];
  if (typeof value !== "string" || !value.trim()) return null;
  return source === "alpr"
    ? { type: "ALPR" as const, identifier: value.trim().toUpperCase() }
    : { type: "FACE" as const, identifier: value.trim() };
}
