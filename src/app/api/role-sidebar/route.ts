import { pageActionCatalog, pageActionGrants } from "@/lib/server/page-action-catalog";
import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { ADMIN_ROLES, handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { sidebarDraft, sidebarGrants } from "@/lib/sidebar-grants";
import { rolePermissions } from "@/lib/service-permissions";
import { sidebarVisibilityKeys } from "@/lib/sidebar-visibility";
import { canManageHikCentral } from "@/lib/server/hikcentral-access";

export const dynamic = "force-dynamic";
const select = { id: true, name: true, permissions: true, hiddenSidebar: true, updatedAt: true } as const;

function roleState(role: { id: string; name: string; permissions: unknown; hiddenSidebar: string[] }) {
  const session = { expires: "", user: { id: role.id, role: role.name, active: true } };
  const permissions = rolePermissions(role.permissions);
  return { id: role.id, name: role.name, permissions, hidden: sidebarVisibilityKeys(role.hiddenSidebar),
    rules: { ...sidebarGrants(role.name, canManageHikCentral(session), permissions), ...pageActionGrants(role.name) } };
}

export const GET = handle(async () => {
  const session = await requireModuleSession("users");
  assertCan(getResource("roles"), session, "read");
  const roles = await prisma.role.findMany({ select, orderBy: { name: "asc" } });
  return NextResponse.json({
    canEdit: ADMIN_ROLES.includes(session.user.role ?? "") && !session.user.hiddenSidebar?.includes("action:roles:edit"),
    integrations: process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED === "true",
    roles: roles.map(roleState), pages: pageActionCatalog(),
  });
});

const edits = z.array(z.object({ roleId: z.string().min(1), changes: z.record(z.boolean()) })).min(1);
export const PATCH = handle(async (request: Request) => {
  const session = await requireModuleSession("users");
  assertCan(getResource("roles"), session, "write");
  assertPageAction(session, "roles", "edit");
  const updates = edits.parse(await request.json());
  await prisma.$transaction(async tx => {
    for (const { roleId, changes } of updates.sort((a, b) => a.roleId.localeCompare(b.roleId))) {
      const role = await tx.role.findUniqueOrThrow({ where: { id: roleId }, select });
      const state = roleState(role);
      if (Object.keys(changes).some(key => !Object.hasOwn(state.rules, key))) {
        throw new HttpError(409, "This menu is restricted for the selected role. Reload the matrix.");
      }
      const draft = sidebarDraft(state, state.rules, changes);
      const result = await tx.role.updateMany({ where: { id: roleId, updatedAt: role.updatedAt },
        data: { hiddenSidebar: [...draft.hidden], permissions: [...draft.permissions] } });
      if (!result.count) throw new HttpError(409, "Another change was saved. Please try again.");
    }
  });
  return NextResponse.json({ saved: true });
});
