import { Prisma } from "@prisma/client";
import { appISOString, formatAppTime } from "@/lib/date-time";

export type FormatCtx = { symbol: string; position: "before" | "after" };

export const num = (v: Prisma.Decimal | number | null | undefined) => (v == null ? 0 : Number(v));

const currencyNumber = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function money(v: Prisma.Decimal | number | null | undefined, ctx: FormatCtx) {
  const n = currencyNumber.format(num(v));
  return ctx.position === "after" ? `${n} ${ctx.symbol}` : `${ctx.symbol}${n}`;
}

export const d = (v: Date | null | undefined) => (v ? formatAppTime(v, "YYYY-MM-DD") : "-");
export const dt = (v: Date | null | undefined) => (v ? formatAppTime(v, "YYYY-MM-DD hh:mm A") : "-");
export const tm = (v: Date | null | undefined) => (v ? formatAppTime(v, "hh:mm A") : "-");

/** Converts a Prisma record into plain JSON values used to pre-fill edit forms. */
export function toRaw(record: Record<string, any>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (v instanceof Date) out[k] = appISOString(v);
    else if (v instanceof Prisma.Decimal) out[k] = v.toNumber();
    else if (Array.isArray(v)) out[k] = v.map((x) => (x && typeof x === "object" ? toRaw(x) : x));
    else if (v && typeof v === "object" && !(v instanceof Uint8Array)) continue; // skip included relations
    else out[k] = v;
  }
  return out;
}
