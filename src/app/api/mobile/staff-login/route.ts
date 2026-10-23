import { NextResponse } from "next/server";
import { z } from "zod";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { issueStaffToken, staffProfileOf } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

const body = z.object({
  code: z.string().trim().min(1, "Enter your staff code").transform((v) => v.toUpperCase()),
  password: z.string().min(1, "Enter your password"),
});

export const POST = handle(async (req: Request) => {
  const { code, password } = body.parse(await req.json());
  const staff = await prisma.staff.findUnique({ where: { code } });
  const valid = staff && staff.status === "Active" && !!staff.mobilePassword && (await compare(password, staff.mobilePassword));
  if (!staff || !valid || !staff.mobilePassword) {
    await writeAccessLog(staff?.name ?? code, "Failed Staff Mobile Login", clientIp(req), "Failed");
    throw new HttpError(401, "Wrong staff code or password");
  }

  await prisma.staff.update({ where: { id: staff.id }, data: { lastMobileLogin: new Date() } });
  await writeAccessLog(staff.name, "Staff Mobile Login", clientIp(req), "Success");
  return NextResponse.json({ token: issueStaffToken(staff.id, staff.mobilePassword), staff: staffProfileOf({ staff }) });
});
