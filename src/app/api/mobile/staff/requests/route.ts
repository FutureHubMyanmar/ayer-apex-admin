import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { dt } from "@/lib/server/format";
import { handle, HttpError } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const rows = await prisma.maintenanceRequest.findMany({
    where: { staffId: staff.id },
    include: { unit: true, technician: true },
    orderBy: { date: "desc" },
    take: 100,
  });
  return NextResponse.json(rows.map((r) => ({
    id: r.id,
    code: r.code,
    unit: r.unit?.unitNumber ?? null,
    category: r.category,
    description: r.description,
    priority: r.priority,
    status: r.status,
    technician: r.technician?.name ?? null,
    requestedAt: dt(r.date),
    updatedAt: dt(r.updatedAt),
  })));
});

const statusBody = z.object({
  id: z.string().min(1),
  status: z.enum(["In Progress", "Completed"]),
});

export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const input = statusBody.parse(await req.json());
  const request = await prisma.maintenanceRequest.findFirst({ where: { id: input.id, staffId: staff.id } });
  if (!request) throw new HttpError(404, "Assigned request not found");
  const updated = await prisma.maintenanceRequest.update({ where: { id: request.id }, data: { status: input.status } });
  return NextResponse.json({ id: updated.id, code: updated.code, status: updated.status, updatedAt: dt(updated.updatedAt) });
});

// Mobile clients may use POST for status actions. Keep PATCH supported for compatibility.
export const POST = PATCH;
