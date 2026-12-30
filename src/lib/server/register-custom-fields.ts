import { randomUUID } from "node:crypto";
import type { Session } from "next-auth";
import type { Tx } from "./resources/types";
import { assertPageAction } from "./page-action-access";
import { HttpError, MANAGER_ROLES } from "./session";

/** Register labels in the same transaction as the master record that uses them. */
export async function registerCustomFields(tx: Tx, labels: string[] | undefined, session: Session) {
  if (!labels?.length) return;
  const existing = await tx.customColumn.findMany({
    where: { name: { in: labels } }, select: { name: true },
  });
  const known = new Set(existing.map(column => column.name));
  const missing = labels.filter(name => !known.has(name)).sort();
  if (!missing.length) return;
  if (!MANAGER_ROLES.includes(session.user.role ?? "") || !session.user.permissions?.includes("settings"))
    throw new HttpError(403, "Permission to create custom columns is required for new field names.");
  assertPageAction(session, "custom-columns", "create");

  for (const name of missing) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const base = (/^[a-z]/.test(slug) ? slug : slug ? "field_" + slug : "field").slice(0, 64);
    const inserted = await tx.customColumn.createMany({
      data: [{ name, field: base, type: "text" }], skipDuplicates: true,
    });
    if (inserted.count || await tx.customColumn.findUnique({ where: { name }, select: { field: true } })) continue;
    // A different label already owns the readable key. Keep that column intact.
    await tx.customColumn.upsert({
      where: { name }, update: {},
      create: { name, field: base.slice(0, 30) + "_" + randomUUID().replaceAll("-", ""), type: "text" },
    });
  }
}
