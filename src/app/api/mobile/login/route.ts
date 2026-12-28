import { NextResponse } from "next/server";
import { z } from "zod";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { issueToken, normalizePhone, profileOf, residentInclude } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

const body = z.object({ phone: z.string().trim().min(1, "Enter your phone number"), password: z.string().min(1, "Enter your password") });

export const POST = handle(async (req: Request) => {
  const { phone, password } = body.parse(await req.json());
  const wanted = normalizePhone(phone);
  const candidates = await prisma.resident.findMany({ where: { appPassword: { not: null }, phone: { not: null } }, include: residentInclude });
  const resident = candidates.find((r) => normalizePhone(r.phone!) === wanted);
  const ip = clientIp(req);

  if (!resident || resident.status !== "Active" || !(await compare(password, resident.appPassword!))) {
    await writeAccessLog(resident?.name ?? phone, "Failed Mobile Login", ip, "Failed");
    throw new HttpError(401, "Wrong phone number or password");
  }

  await prisma.resident.update({ where: { id: resident.id }, data: { lastAppLogin: new Date() } });
  await writeAccessLog(resident.name, "Mobile Login", ip, "Success");
  return NextResponse.json({ token: issueToken(resident.id, resident.appPassword!), resident: await profileOf(resident) });
});
