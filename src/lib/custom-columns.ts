import { z } from "zod";

export const columnTypes = ["text", "number", "date", "checkbox"] as const;
export const customColumn = z.object({
  name: z.string().trim().min(1).max(100),
  field: z.string().trim().regex(/^[a-z][a-z0-9_]{0,63}$/, "Use lowercase letters, digits and underscores"),
  type: z.enum(columnTypes),
});
export type CustomColumn = z.infer<typeof customColumn>;

export function validColumnValue(type: string, value: string) {
  if (!value.trim()) return true;
  if (type === "number") return /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value));
  if (type === "checkbox") return ["Yes", "No"].includes(value);
  if (type === "date") {
    const date = new Date(value + "T00:00:00Z");
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  return type === "text";
}
