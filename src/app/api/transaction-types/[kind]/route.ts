import { NextResponse } from "next/server";
import { nativeScope, nativeScreen } from "@/lib/server/native-modules";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function withColumns<T extends { customFields: string[] }>(types: T[]) {
  const names = [...new Set(types.flatMap(type => type.customFields))];
  const columns = names.length ? await prisma.customColumn.findMany({ where: { name: { in: names } } }) : [];
  return types.map(type => ({ ...type, columns: columns.filter(c => type.customFields.includes(c.name)) }));
}

export const GET = handle(async (_req: Request, context: { params: Promise<{ kind: string }> }) => {
  const params = await context.params;
  const kind = params.kind;
  if (kind !== "request" && kind !== "payment") throw new HttpError(404, "Unknown type");
  const session = await requireModuleSession(kind === "request" ? "maintenance" : "billing");
  const scope = await nativeScope(kind + "-types", session);
  if (scope) {
    const { rows } = await nativeScreen(scope);
    return NextResponse.json(await withColumns(rows.flatMap(row => {
      const name = row.values.name;
      if (typeof name !== "string" || (kind === "request" && name.toLowerCase() === "vip-visitor")) return [];
      const customFields = row.values["custom-fields"] ? JSON.parse(String(row.values["custom-fields"])) : [];
      return [{ id: row.id, name, status: row.state, customFields: Array.isArray(customFields) ? customFields.filter(field => typeof field === "string") : [] }];
    })));
  }
  const query = { select: { id: true, name: true, customFields: true, status: true }, orderBy: { name: "asc" as const } };
  const types = kind === "payment" ? await prisma.paymentType.findMany(query)
    : await prisma.requestType.findMany({ ...query, where: { NOT: { name: { equals: "VIP-Visitor", mode: "insensitive" } } } });
  return NextResponse.json(await withColumns(types));
});
