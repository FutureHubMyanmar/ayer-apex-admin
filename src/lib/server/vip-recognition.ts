export type RecognitionSource = "face" | "alpr";

export function vipIdentityMatches(source: RecognitionSource, event: unknown, configuredIds: string) {
  if (!event || typeof event !== "object") return false;
  const field = source === "face" ? "personId" : "plateNumber";
  const value = (event as Record<string, unknown>)[field];
  if (typeof value !== "string" || !value.trim()) return false;
  const normalize = (id: string) => source === "alpr" ? id.trim().toUpperCase() : id.trim();
  return configuredIds.split(",").some(id => normalize(id) === normalize(value));
}
