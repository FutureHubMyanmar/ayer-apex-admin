"use client";

import { Button, Group } from "@mantine/core";
import { IconCheck, IconCreditCard, IconReceipt, IconX } from "@tabler/icons-react";
import { useCrud } from "./use-crud";
import { useRecordActions } from "./record-actions";
import { decisionAction } from "@/lib/page-actions";
import type { ResourceRow } from "@/lib/client/use-resource";

type Step = { label: string; status: string; color?: string; confirm?: string; variant?: "filled" | "light" | "outline" };

const cancelExpense: Step = { label: "Cancel Expense", status: "Cancelled", color: "red", variant: "outline", confirm: "Cancel this expense?" };

/** What the main button does for each billing record, by its current status. */
const STEPS: Record<string, Record<string, Step[]>> = {
  expenses: {
    Pending: [{ label: "Approve Expense", status: "Approved" }, cancelExpense],
    Approved: [{ label: "Mark as Paid", status: "Paid" }, cancelExpense],
  },
  "late-fees": {
    Unpaid: [{ label: "Mark as Paid", status: "Paid" }, { label: "Waive Fee", status: "Waived", color: "orange", variant: "outline", confirm: "Waive this late fee? The resident won't have to pay it." }],
  },
  payments: {
    Pending: [{ label: "Confirm Payment", status: "Completed", color: "green" }, { label: "Reject Payment", status: "Failed", color: "red", variant: "outline", confirm: "Reject this payment? The bill stays unpaid." }],
    Completed: [{ label: "Mark as Refunded", status: "Refunded", color: "orange", variant: "outline", confirm: "Mark this payment as refunded? The bill becomes unpaid again." }],
  },
  refunds: {
    Pending: [{ label: "Approve Refund", status: "Approved", color: "green" }, { label: "Reject Refund", status: "Rejected", color: "red", variant: "outline", confirm: "Reject this refund request?" }],
    Approved: [{ label: "Mark as Completed", status: "Completed", color: "green" }],
  },
  "financial-reports": { Draft: [{ label: "Publish Report", status: "Published", confirm: "Publish this report?" }] },
};

/** Bills that are settled by recording a payment against them */
export const PAYABLE: Record<string, string> = { invoices: "invoiceId", "maintenance-fees": "maintenanceFeeId", "utility-bills": "utilityBillId", "internet-bills": "utilityBillId", "entertainment-bills": "utilityBillId" };

const amountOf = (v: unknown) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;

/**
 * Main action buttons on a billing detail page: "Record Payment" for bills,
 * status steps (approve / confirm / publish …) for everything else.
 */
export function BillingActions({ resource, id, item, onViewPayments }: { onViewPayments: () => void; resource: string; id: string; item: ResourceRow }) {
  const { update, busy } = useRecordActions(resource, id);
  const payments = useCrud("payments", undefined, false);
  const status = String(item.status ?? "");

  const payField = PAYABLE[resource];
  if (payField) {
    const settled = ["Paid", "Cancelled", "Waived"].includes(status);
    return (
      <>
        {payments.modal}
        {settled ? (
          <Button onClick={onViewPayments} size="sm" radius="md" color="apex" leftSection={<IconReceipt size={20} />}>
            View Payments
          </Button>
        ) : (
          <Button data-page-action="create" data-action-resource="payments"
            size="sm"
            radius="md"
            color="apex"
            leftSection={<IconCreditCard size={20} />}
            // Opens the payment form pre-filled for this bill; saving it as Completed marks the bill Paid
            onClick={() => payments.openCreate({ [payField]: id, amount: item.outstandingAmount ?? amountOf(item.balance ?? item.amount), status: "Completed" })}
          >
            Record Payment
          </Button>
        )}
      </>
    );
  }

  const steps = STEPS[resource]?.[status] ?? [];
  return (
    <Group gap="xs">
      {resource === "payments" && item.receiptUrl && (
        <Button component="a" href={String(item.receiptUrl)} target="_blank" size="sm" radius="md" variant="light" color="teal" leftSection={<IconReceipt size={18} />}>
          View Transfer Screenshot
        </Button>
      )}
      {steps.length === 0 ? (
        <Button size="sm" radius="md" color="gray" variant="light" disabled leftSection={<IconCheck size={20} />}>
          {status || "No action"}
        </Button>
      ) : (
        steps.map(step => (
          <Button data-page-action={decisionAction(resource, { status: step.status }, status) ?? "edit"} data-action-resource={resource}
            key={step.status}
            size="sm"
            radius="md"
            color={step.color ?? "var(--ayer-accent)"}
            variant={step.variant ?? "filled"}
            leftSection={step.variant === "outline" ? <IconX size={18} /> : <IconCheck size={20} />}
            loading={busy === step.status}
            onClick={() => update({ status: step.status }, { confirm: step.confirm })}
          >
            {step.label}
          </Button>
        ))
      )}
    </Group>
  );
}
