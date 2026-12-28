import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  moduleDefinition,
  type ModuleValues,
  type ModuleRow,
} from "@/lib/configured-modules";
import { HttpError, requireSession } from "./session";

export async function moduleActor(currentSession?: Awaited<ReturnType<typeof requireSession>>) {
  const session = currentSession ?? await requireSession();
  const user = await prisma.user.findFirst({
    where: { id: session.user.id, status: "Active", role: { status: "Active" } },
    select: { id: true, roleId: true, staff: { select: { department: true } } },
  });
  if (!user) throw new HttpError(403, "An active role is required");
  return { id: user.id, roleId: user.roleId, department: user.staff?.department ?? null };
}

export async function publishedModule(id: string, tx: Prisma.TransactionClient = prisma) {
  const stored = await tx.configuredModule.findUnique({ where: { id } });
  if (!stored?.published) throw new HttpError(404, "Module unavailable");
  const definition = moduleDefinition.parse(stored.published);
  if (!definition.enabled) throw new HttpError(404, "Module unavailable");
  return definition;
}

export function recordRow(row: {
  ownerId: string;
  department: string | null;
  state: string;
  values: Prisma.JsonValue;
}): ModuleRow {
  return {
    ownerId: row.ownerId,
    department: row.department,
    state: row.state,
    values: row.values as ModuleValues,
  };
}
