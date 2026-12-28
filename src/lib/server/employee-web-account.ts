import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { nextCode } from "./codes";

// Older employees can have a Role and a mobile credential before they have a User.
// Link only after the employee authenticates, and never claim an existing account by email.
export async function employeeWebAccount(email: string, password: string) {
  const where = { email: { equals: email, mode: "insensitive" as const }, userId: null, status: "Active", role: { status: "Active" } };
  const candidates = await prisma.staff.findMany({ where, take: 2 });
  const staff = candidates[0];
  if (candidates.length !== 1 || !staff.mobilePassword || !await compare(password, staff.mobilePassword)) return null;
  try {
    return await prisma.$transaction(async tx => {
      const user = await tx.user.create({ data: {
        code: await nextCode(tx, "USR"), name: staff.name, email, password: staff.mobilePassword!, roleId: staff.roleId,
      }, include: { role: true, staff: { select: { status: true } } } });
      const linked = await tx.staff.updateMany({ where: { ...where, id: staff.id, mobilePassword: staff.mobilePassword, roleId: staff.roleId },
        data: { userId: user.id, roleId: null } });
      if (!linked.count) throw new Error("Employee account changed during sign-in");
      return user;
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return null;
    throw error;
  }
}
