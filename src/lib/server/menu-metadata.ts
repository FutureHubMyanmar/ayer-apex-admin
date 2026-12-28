import { d } from "./format";
import type { Row } from "./resources/types";
import { effectiveStatus } from "./resources/billing";
import { paymentMethodLabel } from "./portal-payment";

const name = { select: { name: true } };
const unit = { select: { unitNumber: true } };
const unitNumber = (r: Row) => r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-";
const status = { status: true };
const unitStatus = { ...status, unit };
const residentUnit = { select: { unit } };
const bill = { ...unitStatus, dueDate: true, month: true };
const paymentSource = { select: { code: true } };

// Only fetch the columns required by dropdowns, tab counts and summary cards.
// Calculated fields must use the same rules as the ordinary row serializers.
type Projection = { select: Row; map?: (r: Row) => Row };
const projections: Record<string, Projection> = {
  maintenanceRequest: { select: { ...status, priority: true } },
  workOrder: { select: { requestId: true, category: true } },
  preventiveTask: {
    select: { id: true, code: true, equipment: true, location: true, frequency: true, nextDue: true, assignedTo: true, ...status },
    map: r => ({ ...r, nextDue: d(r.nextDue), assignedTechnician: r.assignedTo ?? "-", _raw: {} }),
  },
  resident: {
    select: { ...unitStatus, name: true, residentType: name },
    map: r => ({ ...r, unit: unitNumber(r), residentType: r.residentType?.name ?? "-" }),
  },
  familyMember: {
    select: { ...status, name: true, resident: { select: { name: true, unit } } },
    map: r => ({ name: r.name, status: r.status, unit: unitNumber(r), primaryResident: r.resident?.name ?? "-" }),
  },
  moveRequest: {
    select: { ...unitStatus, type: true, residentName: true },
    map: r => ({ ...r, unit: unitNumber(r) }),
  },
  staff: {
    select: { ...status, role: name, user: { select: { role: name } }, department: true },
    map: r => ({ status: r.status, accountRole: (r.user ? r.user.role : r.role)?.name ?? "-", dept: r.department ?? "-" }),
  },
  user: { select: { ...status, role: name }, map: r => ({ status: r.status, role: r.role?.name ?? "-" }) },
  role: { select: { ...status, name: true } },
  accessLog: { select: { ...status, userName: true, action: true }, map: r => ({ user: r.userName, action: r.action, status: r.status }) },
  visitor: { select: { unit }, map: r => ({ hostUnit: unitNumber(r) }) },
  visitorPass: {
    select: { id: true, ...status, hostUnit: unit, type: true, validTo: true },
    map: r => ({ id: r.id, type: r.type, hostUnit: r.hostUnit?.unitNumber ?? "-",
      status: r.status === "Active" && r.validTo <= new Date() ? "Expired" : r.status }),
  },
  visitorApproval: { select: { id: true, ...status, hostUnit: unit }, map: r => ({ ...r, hostUnit: r.hostUnit?.unitNumber ?? "-" }) },
  delivery: { select: { ...unitStatus, item: true }, map: r => ({ ...r, unit: unitNumber(r) }) },
  amenityBooking: {
    select: { ...unitStatus, resident: residentUnit, room: true },
    map: r => ({ unit: unitNumber(r), status: r.status, room: r.room ?? "-" }),
  },
  complaint: { select: { ...unitStatus, resident: residentUnit }, map: r => ({ unit: unitNumber(r), status: r.status }) },
  document: { select: { ...status, documentType: name }, map: r => ({ status: r.status, documentType: r.documentType?.name ?? "-" }) },
  invoice: {
    select: { ...status, dueDate: true, resident: name, unit: { select: {
      unitNumber: true, residents: { where: { status: "Active" }, take: 1, select: { name: true } },
    } } },
    map: r => ({ unit: unitNumber(r), resident: r.resident?.name ?? r.unit?.residents[0]?.name ?? "-", status: effectiveStatus(r.status, r.dueDate) }),
  },
  maintenanceFee: { select: bill, map: r => ({ month: r.month, unit: unitNumber(r), status: effectiveStatus(r.status, r.dueDate) }) },
  utilityBill: { select: { ...bill, code: true, type: name },
    map: r => ({ code: r.code, type: r.type?.name ?? "-", unit: unitNumber(r), status: effectiveStatus(r.status, r.dueDate) }) },
  payment: {
    select: { ...status, paymentMethod: { select: { name: true, code: true } }, resident: name, invoice: { select: { code: true, resident: name } },
      maintenanceFee: paymentSource, utilityBill: paymentSource },
    map: r => ({ status: r.status, method: paymentMethodLabel(r.paymentMethod) ?? "-", resident: r.resident?.name ?? r.invoice?.resident?.name ?? "-",
      invoiceId: r.invoice?.code ?? r.maintenanceFee?.code ?? r.utilityBill?.code ?? "-" }),
  },
  lateFee: { select: { ...status, invoice: { select: { unit, resident: name } } },
    map: r => ({ status: r.status, unit: r.invoice?.unit?.unitNumber ?? "-", resident: r.invoice?.resident?.name ?? "-" }) },
  refund: { select: { ...unitStatus, resident: name }, map: r => ({ status: r.status, unit: unitNumber(r), resident: r.resident?.name ?? "-" }) },
  expense: { select: { ...status, category: true } },
  financialReport: { select: { ...status, type: true } },
  notice: { select: { ...status, audience: true } },
  broadcast: { select: { ...status, channel: true } },
  requestType: { select: { ...status, category: true } },
};

export function metadataProjection(resource: string, model: string) {
  if (resource === "internet-bills" || resource === "entertainment-bills") return {
    select: { month: true, unit: { select: { unitNumber: true, residents: {
      where: { status: "Active" }, take: 1, select: { name: true },
    } } } },
    map: (r: Row) => ({ month: r.month, unit: unitNumber(r), resident: r.unit?.residents[0]?.name ?? "-" }),
  };
  return projections[model];
}
