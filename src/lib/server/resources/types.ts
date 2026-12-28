import type { Prisma } from "@prisma/client";
import type { ZodObject, ZodRawShape } from "zod";
import type { FormatCtx } from "@/lib/server/format";

export type Tx = Prisma.TransactionClient;
export type Row = Record<string, any>;

export type ResourceDef = {
  /** Prisma delegate name, e.g. "invoice" */
  model: string;
  /** Prefix for auto generated codes. `{YEAR}` is replaced with the current year. */
  prefix: string;
  /** When true the user types the code (e.g. parking slot number) instead of auto generating it */
  manualCode?: boolean;
  schema: ZodObject<ZodRawShape>;
  include?: Record<string, unknown>;
  includeForSession?: (session: import("next-auth").Session) => Record<string, unknown>;
  /** Fixed filter applied to every query (e.g. booking kind) */
  where?: Record<string, unknown>;
  /** Optional per-session visibility filter, used for staff-owned records. */
  whereForSession?: (session: import("next-auth").Session) => Record<string, unknown>;
  /** Fixed values merged into every create */
  defaults?: Record<string, unknown>;
  orderBy?: Record<string, unknown> | Record<string, unknown>[];
  /** Label used by relation Selects in forms */
  label: (r: Row) => string;
  /** Converts validated input into Prisma data. Defaults to identity. */
  toData?: (input: Row, tx: Tx, existing?: Row, session?: import("next-auth").Session) => Promise<Row> | Row;
  /** Converts a record into the row shape the page renders */
  serialize: (r: Row, ctx: FormatCtx) => Row;
  /** Side effects after create/update/delete (inside the same transaction) */
  afterWrite?: (tx: Tx, record: Row | null, before?: Row | null) => Promise<void>;
  /** Side effects for a successfully committed create or update. */
  afterSave?: (record: Row, before: Row | null) => Promise<void>;
  /** Roles allowed to write. Omitted = any signed-in user. */
  writeRoles?: string[];
  /** Roles allowed to delete. Omitted = managers and admins. */
  deleteRoles?: string[];
  readOnly?: boolean;
  /** Permission required for every read and mutation, including relation options. */
  permission?: string;
  readRoles?: string[];
  /** Field filled with the signed-in user's name on create */
  stampUser?: string;
  /** Fields excluded from the raw edit payload (e.g. password) */
  hidden?: string[];
};
