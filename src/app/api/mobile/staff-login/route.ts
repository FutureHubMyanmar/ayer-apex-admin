import { activeEmployeeRole, employeeLoginInclude } from "@/lib/server/employee-role";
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

  // Find all active staff matching code, email, or phone (multiple staff may share a phone number)
  const candidates = await prisma.staff.findMany({
    where: {
      status: "Active",
      OR: [
        { code: upperCode },
        { email: { equals: lowerInput, mode: "insensitive" } },
        { user: { email: lowerInput } },
        { phone: rawInput },
        ...(normalized ? [{ phone: { contains: normalized } }] : []),
      ],
    },
    include: employeeLoginInclude,
    orderBy: { createdAt: "desc" },
  });

  let staff: (typeof candidates)[number] | null = null;
  for (const candidate of candidates) {
    const credential = candidate.mobilePassword ?? candidate.user?.password;
    if (activeEmployeeRole(candidate) && credential && await compare(password, credential)) {
      staff = { ...candidate, mobilePassword: credential };
      break;
    }
  }

  if (!staff || !staff.mobilePassword) {
    await writeAccessLog(candidates[0]?.name ?? rawInput, "Failed Staff Mobile Login", clientIp(req), "Failed");
    throw new HttpError(401, "Wrong staff code/phone or password");
  }

  await prisma.staff.update({ where: { id: staff.id }, data: { lastMobileLogin: new Date() } });
  await writeAccessLog(staff.name, "Staff Mobile Login", clientIp(req), "Success");
  return NextResponse.json({ token: issueStaffToken(staff.id, staff.mobilePassword), staff: staffProfileOf({ ...staff, mobilePassword: staff.mobilePassword }) });
});
