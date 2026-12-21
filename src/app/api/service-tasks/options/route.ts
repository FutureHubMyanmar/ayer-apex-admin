import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { canManageServices } from "@/lib/service-permissions";

export const dynamic = "force-dynamic";
export const GET = handle(async () => {
  if (!canManageServices(await requireSession())) throw new HttpError(403, "Service management permission required");
  const [staff, technicians] = await Promise.all([
    prisma.staff.findMany({ where: { status: "Active" }, select: {
      id: true, code: true, name: true, position: true, department: true, mobilePassword: true,
    }, orderBy: { name: "asc" } }),
    prisma.technician.findMany({ where: { status: { not: "Off Duty" } }, select: {
      id: true, name: true, specialty: true, mobileStaffId: true,
    }, orderBy: { name: "asc" } }),
  ]);
  const mobileStaffIds = new Set(staff.filter(person => person.mobilePassword).map(person => person.id));
  return NextResponse.json({
    staff: staff.map(({ mobilePassword, ...person }) => ({ ...person, mobileEnabled: Boolean(mobilePassword) })),
    technicians: technicians.map(({ mobileStaffId, ...person }) => ({
      ...person, mobileEnabled: mobileStaffId !== null && mobileStaffIds.has(mobileStaffId),
    })),
  });
});
