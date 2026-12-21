import type { Session } from "next-auth";

const invoiceCreators = new Set(["super admin", "admin", "account", "accountant", "finance"]);

export function canCreateInvoice(user?: Pick<Session["user"], "active" | "role">) {
  return user?.active === true && invoiceCreators.has(user.role?.trim().toLowerCase() ?? "");
}
