import { NextResponse } from "next/server";
import { z } from "zod";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { issueToken, requireResident } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

const body = z.object({ current: z.string().min(1, "Enter your current password"), next: z.string().min(6, "New password needs at least 6 characters") });

/** Changes the resident's own app password; returns a fresh token (old ones stop working). */
export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const { current, next } = body.parse(await req.json());
  if (!(await compare(current, resident.appPassword!))) throw new HttpError(400, "Current password is wrong");
  const appPassword = await hash(next, 10);
  await prisma.resident.update({ where: { id: resident.id }, data: { appPassword } });
  return NextResponse.json({ token: issueToken(resident.id, appPassword) });
});
