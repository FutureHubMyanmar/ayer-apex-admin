import { NextResponse } from "next/server";
import { z } from "zod";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { clientIp, handle, HttpError } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";

const schema = z.object({
  name: z.string().trim().min(2, "Name is too short"),
  email: z.string().trim().toLowerCase().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

/**
 * Self registration. The very first account becomes Super Admin so a fresh
 * install can be bootstrapped; later accounts get the "Staff" role and must be
 * activated by an admin from User Management.
 */
export const POST = handle(async (req: Request) => {
  const input = schema.parse(await req.json());
  if (await prisma.user.findUnique({ where: { email: input.email } })) {
    throw new HttpError(409, "An account with this email already exists");
  }

  const user = await prisma.$transaction(async (tx) => {
    const isFirst = (await tx.user.count()) === 0;
    const roleName = isFirst ? "Super Admin" : "Staff";
    const role =
      (await tx.role.findUnique({ where: { name: roleName } })) ??
      (await tx.role.create({ data: { code: await nextCode(tx, "ROL"), name: roleName } }));
    return tx.user.create({
      data: {
        code: await nextCode(tx, "USR"),
        name: input.name,
        email: input.email,
        password: await hash(input.password, 10),
        roleId: role.id,
        status: isFirst ? "Active" : "Pending",
      },
    });
  });

  await writeAccessLog(user.name, "Registered", clientIp(req));
  return NextResponse.json({ ok: true, active: user.status === "Active" }, { status: 201 });
});
