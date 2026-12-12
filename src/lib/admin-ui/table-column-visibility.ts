export const SERIAL_COLUMN_KEY = "__serial";

/** Ignore corrupt and obsolete preferences and always retain one data column. */
export function parseHiddenColumns(raw: string | null, dataKeys: readonly string[], hasSerial: boolean): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const allowed = new Set(hasSerial ? [...dataKeys, SERIAL_COLUMN_KEY] : dataKeys);
    const hidden = [...new Set(parsed.filter((key): key is string => typeof key === "string" && allowed.has(key)))];
    if (dataKeys.length && dataKeys.every((key) => hidden.includes(key))) return hidden.filter((key) => key !== dataKeys[0]);
    return hidden;
  } catch { return []; }
}

export function toggleHiddenColumn(hidden: readonly string[], key: string, dataKeys: readonly string[], hasSerial: boolean): string[] {
  if (key !== SERIAL_COLUMN_KEY && !dataKeys.includes(key)) return [...hidden];
  if (key === SERIAL_COLUMN_KEY && !hasSerial) return [...hidden];
  if (hidden.includes(key)) return hidden.filter((item) => item !== key);
  if (key !== SERIAL_COLUMN_KEY && dataKeys.filter((item) => !hidden.includes(item)).length <= 1) return [...hidden];
  return [...hidden, key];
}
