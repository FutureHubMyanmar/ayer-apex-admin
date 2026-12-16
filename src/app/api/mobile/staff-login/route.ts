import { NextResponse } from "next/server";
import { z } from "zod";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { issueStaffToken, normalizePhone, staffProfileOf } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

const body = z.object({
  code: z.string().trim().min(1, "Please Add Code Field"),
  password: z.string().min(1, "Please Add Password Field"),
});

export const POST = handle(async (req: Request) => {
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "body");
      if (!fieldErrors[field]) {
        fieldErrors[field] = field === "code" ? "Please Add Code Field" : field === "password" ? "Please Add Password Field" : issue.message;
      }
    }
    return NextResponse.json({ error: "Validation failed", fieldErrors }, { status: 400 });
  }
  const { code, password } = parsed.data;
  const rawInput = code.trim();
  const upperCode = rawInput.toUpperCase();
  const lowerInput = rawInput.toLowerCase();
  const normalized = normalizePhone(rawInput);

  // Find staff by code, email, or phone
  const staff = await prisma.staff.findFirst({
    include: { staffType: { select: { name: true } } },
    where: {
      status: "Active",
      OR: [
        { code: upperCode },
        { email: lowerInput },
        { phone: rawInput },
        ...(normalized ? [{ phone: { contains: normalized } }] : []),
      ],
    },
    include: { staffType: { select: { name: true, status: true } } },
  });

  const valid = staff && !!staff.mobilePassword && (await compare(password, staff.mobilePassword));
  if (!staff || !valid || !staff.mobilePassword) {
    await writeAccessLog(staff?.name ?? rawInput, "Failed Staff Mobile Login", clientIp(req), "Failed");
    throw new HttpError(401, "Wrong staff code/phone or password");
  }

  await prisma.staff.update({ where: { id: staff.id }, data: { lastMobileLogin: new Date() } });
  await writeAccessLog(staff.name, "Staff Mobile Login", clientIp(req), "Success");
  return NextResponse.json({ token: issueStaffToken(staff.id, staff.mobilePassword), staff: staffProfileOf(staff) });
});
