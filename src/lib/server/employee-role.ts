import type { Prisma, Role } from "@prisma/client";

export const employeeRoleInclude = {
  role: true, user: { select: { status: true, role: true } },
} as const;

export const employeeLoginInclude = {
  ...employeeRoleInclude,
  user: { select: { ...employeeRoleInclude.user.select, password: true } },
} as const;

type EmployeeAccess = {
  status: string;
  role: Role | null;
  user: { status: string; role: Role | null } | null;
};

export function activeEmployeeRole(employee: EmployeeAccess) {
  const role = employee.user ? employee.user.role : employee.role;
  if (employee.status !== "Active" || (employee.user && employee.user.status !== "Active")) return null;
  return role?.status === "Active" ? role : null;
}

export function employeeRoleWhere(name: Prisma.StringFilter): Prisma.StaffWhereInput {
  const role = { is: { status: "Active", name } };
  return { OR: [{ userId: null, role }, { user: { is: { status: "Active", role } } }] };
}
