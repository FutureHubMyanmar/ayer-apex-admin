import { NextResponse } from "next/server";
import { z } from "zod";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { issueStaffToken, requireStaff } from "@/lib/server/mobile-auth";
import { handle, HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const body = z.object({
  current: z.string().min(1, "Enter your current password"),
  next: z.string().min(6, "New password needs at least 6 characters"),
});

/**
 * Changes the signed-in staff member's own mobile password (Manager, Security, Servicer);
 * returns a fresh staff token and records a private in-app notification for that staff only.
 */
export const POST = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const { current, next } = body.parse(await req.json());
  if (!staff.mobilePassword || !(await compare(current, staff.mobilePassword))) {
    throw new HttpError(400, "Current password is wrong");
  }

  const mobilePassword = await hash(next, 10);
  await prisma.$transaction(async (tx) => {
    if (staff.userId) {
      await tx.user.updateMany({
        where: { id: staff.userId, password: staff.mobilePassword }, data: { password: mobilePassword },
      });
    }
    await tx.staff.update({
      where: { id: staff.id },
      data: { mobilePassword },
    });
    await tx.notification.create({
      data: {
        code: await nextCode(tx, "NOT"),
        staffId: staff.id,
        userId: null,
        type: "PASSWORD_CHANGED",
        title: "Password changed",
        message:
          "Your Ayer Apex account password was updated successfully. If you didn't make this change, please contact the management office.",
      },
    });
  });

  return NextResponse.json({
    token: issueStaffToken(staff.id, mobilePassword),
  });
});
