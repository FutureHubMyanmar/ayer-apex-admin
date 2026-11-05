import { z } from "zod";
import { appDayjs } from "@/lib/date-time";

const empty = z.union([z.literal(""), z.null(), z.undefined()]);

export const str = z.string().trim().min(1, "Required");
export const optStr = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null));
/** Foreign key id — empty string from a cleared Select becomes null */
export const ref = optStr;
export const date = z.preprocess((v) => {
  if (typeof v === "string" && v.trim()) {
    try { return appDayjs(v).toDate(); } catch { return v; }
  }
  return v;
}, z.coerce.date());
export const optDate = z.union([empty, date]).transform((v) => (v instanceof Date ? v : null));
export const money = z.coerce.number().min(0, "Must be 0 or more");
export const optMoney = z.union([empty, z.coerce.number().min(0)]).transform((v) => (typeof v === "number" ? v : null));
export const int = z.coerce.number().int();
export const optInt = z.union([empty, z.coerce.number().int()]).transform((v) => (typeof v === "number" ? v : null));
export const optNum = z.union([empty, z.coerce.number()]).transform((v) => (typeof v === "number" ? v : null));
export const bool = z.coerce.boolean();
