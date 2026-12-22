import { appDayjs } from "@/lib/date-time";
import { activeVisitorPassWhere } from "@/lib/visitor-dashboard";
import type { Row } from "./resources/types";

// Only fields whose displayed calendar day is the Myanmar day of this column.
// Keep legacy master-list date/search precedence in filterMenuRows.
const dateColumns: Record<string, string> = {
  invoices: "issueDate", "maintenance-fees": "dueDate", "utility-bills": "dueDate",
  "internet-bills": "dueDate", "entertainment-bills": "dueDate", payments: "date",
  "maintenance-requests": "date", "preventive-tasks": "nextDue", "work-orders": "createdAt",
  visitors: "checkIn", "gym-bookings": "startAt", "pool-bookings": "startAt",
  "meeting-bookings": "startAt", "bbq-bookings": "startAt", "event-bookings": "startAt",
  expenses: "date", refunds: "date", "late-fees": "createdAt", "financial-reports": "date",
  complaints: "date", residents: "moveInDate", "family-members": "createdAt", "move-requests": "date",
  "visitor-passes": "validFrom", "visitor-approvals": "requestedAt", deliveries: "arrival",
  staff: "joinDate", attendance: "date", shifts: "date", announcements: "date", notices: "date",
  broadcasts: "sentAt", feedback: "date", documents: "date", users: "createdAt", roles: "createdAt",
  "access-logs": "timestamp",
};

export function billingStatusWhere(status: string, today: Date) {
  if (status === "Overdue") return { OR: [{ status }, { status: "Unpaid", dueDate: { lt: today } }] };
  if (status === "Unpaid") return { status, dueDate: { gte: today } };
  return { status };
}

export function pushMenuFilters(resource: string, query: URLSearchParams, where: Row, today: Date) {
  const add = (condition: Row) => { where.AND = [...[where.AND ?? []].flat(), condition]; };
  if (resource === "visitor-passes" && query.get("f.status") === "Active") {
    add(activeVisitorPassWhere());
    query.delete("f.status");
  }
  if (resource === "visitor-passes" && query.has("f.code")) {
    const code = query.get("f.code")?.trim();
    if (code) add({ code: { contains: code.replace(/[\\%_]/g, char => "\\" + char), mode: "insensitive" } });
    query.delete("f.code");
  }
  const column = dateColumns[resource];
  if (column) {
    for (const key of ["start", "end"]) {
      const text = query.get(key);
      if (!text || text < "1970-01-01" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) continue;
      const day = appDayjs(text);
      if (!day.isValid() || day.format("YYYY-MM-DD") !== text) continue;
      add({ [column]: key === "start" ? { gte: day.toDate() } : { lt: day.add(1, "day").toDate() } });
      query.delete(key);
    }
  }
  if (resource === "visitor-approvals" && query.get("f.status") === "All") query.delete("f.status");
  if (["invoices", "maintenance-fees", "utility-bills", "internet-bills", "entertainment-bills"].includes(resource)) {
    for (const key of resource === "invoices" ? ["f.status", "tab"] : ["f.status"]) {
      const status = query.get(key);
      if (status) { add(billingStatusWhere(status, today)); query.delete(key); }
    }
  }
  if (resource === "utility-bills") {
    for (const key of ["tab", "f.type"]) {
      const type = query.get(key);
      if (type && type !== "-") { add({ type: { name: type } }); query.delete(key); }
    }
  }
  if (["internet-bills", "entertainment-bills", "maintenance-fees"].includes(resource)) {
    const month = query.get("f.month");
    if (month) { add({ month }); query.delete("f.month"); }
  }
}
