import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nativeId } from "@/lib/native-modules";
import type { ResourceDef } from "./resources/types";

export const serviceTypes = ["Internet", "Entertainment"];
export function ordinaryUtilities(
  names = serviceTypes,
): Prisma.UtilityBillWhereInput {
  return {
    OR: [
      { typeId: null },
      { type: { is: { NOT: { name: { in: names, mode: "insensitive" } } } } },
    ],
  };
}
export async function publishedServiceTypes(
  db: Prisma.TransactionClient = prisma,
) {
  const ids = ["utility-bills", "internet-bills", "entertainment-bills"].map(
    nativeId,
  );
  const rows = await db.configuredModule.findMany({
    where: { id: { in: ids } },
    select: { id: true, published: true },
  });
  const active = new Set(rows.filter((r) => r.published).map((r) => r.id));
  return active.has(ids[0])
    ? serviceTypes
    : serviceTypes.filter((_, i) => active.has(ids[i + 1]));
}
// Before the first publication the legacy Utilities screen also lists service bills.
export async function effectiveUtilityResource(
  def: ResourceDef,
): Promise<ResourceDef> {
  if (def.model !== "utilityBill" || def.prefix !== "UTL" || def.where)
    return def;
  const types = await publishedServiceTypes();
  return types.length ? { ...def, where: ordinaryUtilities(types) } : def;
}
