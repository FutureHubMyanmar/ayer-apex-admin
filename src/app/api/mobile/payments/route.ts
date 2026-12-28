import {mobileDomainWrite, residentModuleRows } from "@/lib/server/native-modules";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextCode, PAYMENT_CODE_PREFIX } from "@/lib/server/codes";
import { handle, HttpError } from "@/lib/server/session";
import { num } from "@/lib/server/format";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { BILL_KINDS, findUnitBill, type BillKind } from "@/lib/server/mobile-bills";

export const dynamic = "force-dynamic";

const MAX_RECEIPT = 10 * 1024 * 1024;

const fields = z.object({
  kind: z.enum(BILL_KINDS as [BillKind, ...BillKind[]]),
  billId: z.string().min(1),
  paymentMethodId: z.string().min(1, "Choose a payment method"),
  reference: z.string().trim().max(100).optional().transform((v) => v || null),
  note: z.string().trim().max(500).optional().transform((v) => v || null),
});

/**
 * A resident reports that they paid a bill (e.g. by KPay / bank transfer), with the
 * transaction number and/or a screenshot. It is saved as a Pending payment; the bill
 * becomes Paid once the office marks the payment Completed on the Payments page.
 */
export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);
  const form = await req.formData();
  const input = fields.parse(Object.fromEntries(Array.from(form.entries()).filter(([, v]) => typeof v === "string")));
  const receipt = form.get("receipt");
  if (!input.reference && !(receipt instanceof File)) throw new HttpError(400, "Enter the transaction number or attach the payment screenshot");
  if (receipt instanceof File && receipt.size > MAX_RECEIPT) throw new HttpError(413, "Screenshot is larger than 10 MB");

  const bill = await findUnitBill(unitId, input.kind, input.billId,resident);
  const link = input.kind === "invoice" ? { invoiceId: bill.id } : input.kind === "maintenance-fee" ? { maintenanceFeeId: bill.id } : { utilityBillId: bill.id };
  if (await prisma.payment.findFirst({ where: { ...link, status: "Pending" } })) {
    throw new HttpError(409, "A payment for this bill is already waiting for confirmation");
  }
  const method = await prisma.paymentMethod.findFirst({ where: { id: input.paymentMethodId, status: "Active", code: { not: "DEMO-PORTAL" } } });
  if (!method || !(await residentModuleRows("payment-methods",resident,[method],["name","type","account"])).length) throw new HttpError(400, "Choose a payment method");

  // Outstanding balance: invoices can be part-paid, other bills are all-or-nothing
  let amount = num(bill.amount);
  if (input.kind === "invoice") {
    const paid = await prisma.payment.aggregate({ where: { invoiceId: bill.id, status: "Completed" }, _sum: { amount: true } });
    amount = Math.max(amount - num(paid._sum.amount), 0);
  }

  const payment = await prisma.$transaction(async (tx) => {
    const file =
      receipt instanceof File
        ? await tx.storedFile.create({
            data: { name: receipt.name || "receipt.jpg", mimeType: receipt.type || "image/jpeg", size: receipt.size, data: Buffer.from(await receipt.arrayBuffer()) },
            select: { id: true },
          })
        : null;
    const saved=await tx.payment.create({
      data: {
        code: await nextCode(tx, PAYMENT_CODE_PREFIX),
        ...link,
        fromMobile: true,
        residentId: resident.id,
        paymentMethodId: method.id,
        amount,
        reference: input.reference,
        note: input.note ? `${input.note} (submitted from mobile app)` : "Submitted from mobile app",
        receiptId: file?.id ?? null,
        status: "Pending",
      },
    });
    await mobileDomainWrite(tx,"payments",{...resident,department:null},saved,"create",["payment-method-id",...(input.reference?["reference"]:[]),...(input.note?["note"]:[])]);
    return saved;
  });

  return NextResponse.json({ id: payment.id, code: payment.code, status: payment.status }, { status: 201 });
});
