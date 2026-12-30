import type { Row } from "./resources/types";

const fields = (names: string) => Object.fromEntries(names.split(" ").map(field => [field, true]));
const name = { select: { name: true } };
const unit = { select: { unitNumber: true } };
const resident = { select: { name: true, unitId: true, phone: true, unit } };
const invoice = { select: { code: true, unitId: true, residentId: true, unit, resident: name } };

// The session-specific include is the ceiling for the relationships a list can read.
// Keep nested where/order/take clauses (especially assignment and occupancy rules).
export function menuSelect(model: string, included?: Row) {
  const relations = { ...included };
  if (relations.paymentMethod === true) relations.paymentMethod = { select: { name: true, code: true } };
  for (const key of ["staffType", "residentType", "documentType", "role"]) {
    if (relations[key] === true) relations[key] = name;
  }
  if (relations.staff === true) relations.staff = { select: { name: true, position: true } };
  if (relations.resident) relations.resident = resident;
  if (relations.invoice) relations.invoice = invoice;
  if (relations.type === true) relations.type = { select: { name: true, unit: true } };
  for (const key of ["unit", "hostUnit"]) {
    if (!relations[key]) continue;
    const residents = relations[key].include?.residents;
    if (residents) {
      relations[key] = { select: { unitNumber: true, residents: {
        ...residents, select: residents.select ?? { id: true, name: true },
      } } };
    } else if (model === "resident") {
      relations.unit = { select: { unitNumber: true, building: name, floor: { select: { building: name } } } };
    } else if (relations[key] === true) relations[key] = unit;
  }
  if (model === "invoice") {
    delete relations.items;
    relations.payments = { ...relations.payments, select: { amount: true } };
  }
  if (model === "payment") {
    relations.maintenanceFee = { select: { code: true, month: true, unitId: true, unit } };
    relations.utilityBill = { select: { code: true, month: true, unitId: true, unit, type: name } };
  }
  if (model === "workOrder") {
    relations.request = { select: { code: true } };
    relations.followUpOf = { select: { code: true } };
    relations.technician = name;
  }
  if (model === "maintenanceRequest") {
    delete relations.visitorImage;
    delete relations.vipIdentity;
    delete relations.vipVisitor;
    if (relations.workOrders) relations.workOrders = {
      ...relations.workOrders, include: { ...relations.workOrders.include, technician: name },
    };
  }
  const lookup = "id code name description status createdAt";
  const scalarFields: Record<string, string> = {
    paymentType: lookup + " customFields", residentType: lookup + " customFields", staffType: lookup + " customFields", documentType: lookup + " customFields",
    utilityBillType: lookup + " unit rate customFields", requestType: lookup + " category customFields",
    unitType: "id code name size rooms price color isServiceApartment isOffice createdAt customFields",
    paymentMethod: "id code name type account logo status createdAt customFields",
    role: lookup + " permissions profileKind",
    accessLog: "id code userName action ipAddress status timestamp",
    payment: "id code invoiceId maintenanceFeeId utilityBillId receiptId note residentId paymentMethodId paymentTypeId customValues amount date reference status fromMobile",
    lateFee: "id code invoiceId amount daysLate status createdAt",
    refund: "id code unitId residentId amount reason date status",
    expense: "id code category description vendor amount date status",
    financialReport: "id code name type periodStart periodEnd generatedBy date status summary",
    notice: "id code title content audience date expiresAt status",
    broadcast: "id code title message channel audience sentAt status",
    feedback: "id code residentId unitId subject message date status createdAt",
    maintenanceRequest: "id code unitId technicianId staffId category description priority status date cost createdAt approvedAt categories requestTypeId customValues",
    workOrder: "id code task location priority date status technicianId requestId vipId category staffId department followUpOfId complaintReason cost createdAt",
    preventiveTask: "id code equipment location frequency nextDue lastService assignedTo checklist status notes createdAt",
    complaint: "id code residentId unitId subject description date status response respondedAt createdAt",
    user: "id code name email roleId status lastLogin createdAt",
    resident: "id code name phone email unitId residentTypeId moveInDate moveOutDate status createdAt appPassword lastAppLogin nrc",
    staff: "id code name userId phone email position roleId staffTypeId department joinDate status createdAt mobilePassword",
    invoice: "id code unitId residentId amount issueDate dueDate status note",
    maintenanceFee: "id code unitId amount month dueDate status createdAt",
    utilityBill: "id code unitId typeId reading amount month dueDate status createdAt",
    visitor: "id code name phone unitId type purpose checkIn expectedOut checkOut status",
    familyMember: "id code name residentId relation age phone status createdAt",
    moveRequest: "id code type residentName phone unitId date remark status",
    attendance: "id code staffId date checkIn checkOut status",
    shift: "id code staffId date startTime endTime status",
    amenityBooking: "id code kind residentId unitId startAt endAt guests trainer room note status",
    announcement: "id code title content priority date status",
    document: "id code name documentTypeId date fileId status remark",
    delivery: "id code company driverName phone recipientName gate unitId item arrival departure status",
    visitorApproval: "id code visitorName hostUnitId gate purpose notes securityOfficer requestedAt status",
    visitorPass: "id code visitorName phone hostUnitId invitedByResidentId vehicleNo purpose validFrom validTo type status createdAt",
  };
  return scalarFields[model] ? { select: { ...fields(scalarFields[model]), ...relations } } : { include: relations };
}
