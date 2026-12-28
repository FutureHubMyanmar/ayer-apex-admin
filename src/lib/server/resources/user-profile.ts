import { nextCode } from "../codes";
import type { Row, Tx } from "./types";

// Automatic covers built-in roles. Custom roles can select their profile on the Roles form.
const employeeRoles = new Set(["employee", "staff", "manager", "front desk", "security", "security guard",
  "finance", "maintenance", "cleaning", "parking", "technician", "service", "demo employee", "demo front desk"]);

export function userProfileKind(role: { name: string; profileKind: string } | null) {
  if (!role) return "User";
  if (role.profileKind !== "Automatic") return role.profileKind;
  const name = role.name.trim().toLowerCase();
  if (name === "resident" || name === "demo resident") return "Resident";
  return employeeRoles.has(name) ? "Employee" : "User";
}

export async function createUserProfile(tx: Tx, account: Row) {
  if (!account.roleId) return;
  const role = await tx.role.findUniqueOrThrow({ where: { id: account.roleId }, select: { name: true, profileKind: true } });
  const kind = userProfileKind(role);
  const identity = { userId: account.id, name: account.name, email: account.email };
  if (kind === "Resident") {
    await tx.resident.create({ data: { ...identity, code: await nextCode(tx, "RES"), roleId: account.roleId,
      status: account.status === "Active" ? "Active" : "Inactive" } });
  } else if (kind === "Employee") {
    await tx.staff.create({ data: { ...identity, code: await nextCode(tx, "EMP"), mobilePassword: account.password } });
  }
}
