import { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { billingLedger } from "./billing-ledger";
import { agingBands } from "./management-finance";
import { reportScope } from "./management-report";

const options = z.object({
  asOf: z.string().datetime(),
  band: z.string().default("all").refine(id => id === "all" || agingBands.some(b => b.id === id)),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  q: z.string().trim().max(120).default(""),
  export: z.enum(["1"]).optional(),
});

export type AgingBill = {
  key: string; code: string; tower: string; unit: string | null;
  issued: string; due: string | null; age: number | null; daysSinceIssue: number;
  billed: number; paid: number; outstanding: number;
  category: string; reference: string | null;
  items: { description: string; quantity: number; amount: number }[];
};

export async function agingDetails(session: Session, input: Record<string, string>) {
  const opts = options.parse(input);
  const asOf = appDayjs(opts.asOf);
  const now = appDayjs();
  const { tower, end, until,scope } = await reportScope(session, input, asOf.isBefore(now) ? asOf : now);
  const group = agingBands.find(b => b.id === opts.band);
  const range = !group ? Prisma.empty : group.id === "undated" ? Prisma.sql`AND age IS NULL` :
    Prisma.sql`${group.min == null ? Prisma.empty : Prisma.sql`AND age >= ${group.min}`}
               ${group.max == null ? Prisma.empty : Prisma.sql`AND age <= ${group.max}`}`;

  // Filter balances before looking up invoice lines. A mixed invoice stays one receivable.
  const [result] = await prisma.$queryRaw<{ total: number; outstanding: number; rows: AgingBill[] }[]>`
    WITH ${billingLedger(until, tower, "",scope)}, unpaid AS (
      SELECT *, ${end}::date - ("dueDate" + interval '06:30')::date AS age
      FROM balances WHERE remaining > 0
    ), candidates AS (
      SELECT b.key, b.code, coalesce(t.name, 'Unassigned') AS tower, u."unitNumber" AS unit,
        to_char(b."issueDate" + interval '06:30', 'YYYY-MM-DD') AS issued,
        to_char(b."dueDate" + interval '06:30', 'YYYY-MM-DD') AS due, age,
        ${end}::date - (b."issueDate" + interval '06:30')::date AS "daysSinceIssue",
        b.amount AS billed, b.amount - b.remaining AS paid, b.remaining AS outstanding,
        coalesce(b.category, 'Invoice') AS category, b.reference
      FROM unpaid b
      LEFT JOIN "Unit" u ON u.id = b."unitId"
      LEFT JOIN "Building" t ON t.id = b.building
      WHERE true ${range}
    ), matched AS (
      SELECT c.* FROM candidates c
      ${opts.q ? Prisma.sql`WHERE strpos(lower(concat_ws(' ', c.code, c.tower, c.unit, c.category, c.reference)), lower(${opts.q})) > 0
        OR EXISTS (SELECT 1 FROM "InvoiceItem" x WHERE 'invoice:' || x."invoiceId" = c.key
          AND strpos(lower(x.description), lower(${opts.q})) > 0)` : Prisma.empty}
    ), page AS (
      SELECT * FROM matched ORDER BY age DESC NULLS LAST, outstanding DESC, key
      ${opts.export ? Prisma.empty : Prisma.sql`LIMIT ${DEFAULT_PAGE_SIZE} OFFSET ${(opts.page - 1) * DEFAULT_PAGE_SIZE}`}
    ), lines AS (
      SELECT p.key, jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity,
        'amount', i.quantity * i."unitPrice") ORDER BY i.id) AS items
      FROM page p JOIN "InvoiceItem" i ON 'invoice:' || i."invoiceId" = p.key GROUP BY p.key
    )
    SELECT count(*)::int AS total, coalesce(sum(outstanding),0)::float8 AS outstanding,
      (SELECT coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('items',coalesce(l.items,'[]'::jsonb))
        ORDER BY p.age DESC NULLS LAST, p.outstanding DESC, p.key), '[]'::jsonb)
        FROM page p LEFT JOIN lines l USING (key)) AS rows
    FROM matched`;
  return result;
}

export type AgingDetails = Awaited<ReturnType<typeof agingDetails>>;
