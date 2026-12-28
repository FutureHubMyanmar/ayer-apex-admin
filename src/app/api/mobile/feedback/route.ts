import { employeeRoleWhere } from "@/lib/server/employee-role";
import { NextResponse } from "next/server";
import { z } from "zod";
import { appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { requireResident } from "@/lib/server/mobile-auth";
import { handle } from "@/lib/server/session";

export const dynamic = "force-dynamic";

function serializeFeedback(f: {
  id: string;
  code: string;
  subject: string;
  message: string | null;
  date: Date;
  status: string;
}) {
  return {
    id: f.id,
    code: f.code,
    subject: f.subject,
    message: f.message ?? "",
    date: appISOString(f.date),
    status: f.status,
  };
}

/** Lists the signed-in resident's own feedback submissions. */
export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const rows = await prisma.feedback.findMany({
    where: { residentId: resident.id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  return NextResponse.json(rows.map(serializeFeedback));
});

const createBody = z.object({
  subject: z.string().trim().min(2, "Please enter a subject").max(150, "Subject is too long"),
  message: z.string().trim().max(1000, "Message is too long").optional().default(""),
});

/** Submits a new feedback item from the mobile app so it appears in Admin > Communication > Feedback. */
export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const input = createBody.parse(await req.json());

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.feedback.create({
      data: {
        code: await nextCode(tx, "FB"),
        residentId: resident.id,
        unitId: resident.unitId,
        subject: input.subject,
        message: input.message || null,
        status: "Pending",
      },
    });
    const now = new Date();
    const unitNum = resident.unit?.unitNumber?.trim();
    const title = `New Feedback (${row.code})`;
    const body = `${resident.name}${unitNum ? ` (Unit ${unitNum})` : ""}: ${row.subject}`;
    const [users, managerStaff] = await Promise.all([
      tx.user.findMany({
        where: { status: "Active", role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } } },
        select: { id: true },
      }),
      tx.staff.findMany({
        where: { status: "Active", ...employeeRoleWhere({ in: ["Manager"], mode: "insensitive" }) },
        select: { id: true },
      }),
    ]);
    for (const user of users) {
      await tx.notification.create({
        data: { code: await nextCode(tx, "NOT"), userId: user.id, type: "FEEDBACK_SUBMITTED", title, message: body, createdAt: now },
      });
    }
    for (const person of managerStaff) {
      await tx.notification.create({
        data: { code: await nextCode(tx, "NOT"), staffId: person.id, type: "FEEDBACK_SUBMITTED", title, message: body, createdAt: now },
      });
      await tx.pushDelivery.create({
        data: { staffId: person.id, title, body, data: { type: "FEEDBACK_SUBMITTED", feedbackId: row.id, feedbackCode: row.code } },
      });
    }
    return row;
  });

  return NextResponse.json(serializeFeedback(created), { status: 201 });
});
