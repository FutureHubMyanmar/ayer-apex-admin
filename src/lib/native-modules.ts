import { forms } from "./client/fields";
import {
  defaultModuleChart,
  moduleDefinition,
  type ModuleDefinition,
} from "./configured-modules";

type Source = { name: string; path: string; state: string; columns: string[] };
const lookup = (name: string, page: string, extra: string[] = []): Source => ({
  name,
  path: "/dashboard/master-setting/" + page,
  state: "Active",
  columns: ["name!", "description", ...extra],
});
// Columns are the native form contract. New keys live in the configuration record.
export const nativeSources: Record<string, Source> = {
  "maintenance-fees": {
    name: "Maintenance fees",
    path: "/dashboard/billing/maintenance",
    state: "Unpaid",
    columns: ["unitId", "amount!:number", "month!", "dueDate!:date"],
  },
  "late-fees": {
    name: "Late fees",
    path: "/dashboard/billing/late-fees",
    state: "Unpaid",
    columns: ["invoiceId", "amount!:number", "daysLate:number"],
  },
  refunds: {
    name: "Refunds",
    path: "/dashboard/billing/refunds",
    state: "Pending",
    columns: ["unitId", "residentId", "amount!:number", "reason!", "date:date"],
  },
  expenses: {
    name: "Expenses",
    path: "/dashboard/billing/expenses",
    state: "Pending",
    columns: [
      "category!",
      "description!",
      "vendor",
      "amount!:number",
      "date:date",
    ],
  },
  technicians: {
    name: "Technicians",
    path: "/dashboard/maintenance/technician",
    state: "Available",
    columns: ["name!", "specialty!", "phone", "mobileStaffId"],
  },
  complaints: {
    name: "Complaints",
    path: "/dashboard/maintenance/complaints",
    state: "Pending",
    columns: [
      "residentId",
      "unitId",
      "subject!",
      "description",
      "date:date",
      "response",
    ],
  },
  "preventive-tasks": {
    name: "Preventive schedules",
    path: "/dashboard/maintenance/preventive",
    state: "Scheduled",
    columns: [
      "equipment!",
      "location!",
      "frequency!",
      "nextDue!:date",
      "lastService:date",
      "assignedTo",
      "checklist:json",
      "notes",
    ],
  },
  units: {
    name: "Units",
    path: "/dashboard/units",
    state: "Available",
    columns: [
      "unitNumber!",
      "buildingId",
      "floorId",
      "unitTypeId",
      "bedrooms:number",
      "bathrooms:number",
      "size:number",
      "monthlyFee:number",
    ],
  },
  buildings: {
    name: "Buildings",
    path: "/dashboard/buildings",
    state: "Active",
    columns: [
      "name!",
      "address",
      "manager",
      "constructionYear:number",
      "color",
      "layoutCols:number",
      "layoutRows:number",
      "floorHeight:number",
      "modelFileId",
      "modelScale:number",
      "modelKind",
      "modelOverlay:json",
    ],
  },
  facilities: {
    name: "Facilities",
    path: "/dashboard/facilities",
    state: "Open",
    columns: [
      "name!",
      "location",
      "openingTime",
      "closeTime",
      "capacity:number",
      "remark",
      "color",
    ],
  },
  floors: {
    name: "Floors",
    path: "/dashboard/floors",
    state: "Active",
    columns: ["buildingId!", "name!", "level:number", "type"],
  },
  "unit-types": {
    name: "Unit types",
    path: "/dashboard/master-setting/unit-types",
    state: "Active",
    columns: [
      "name!",
      "size:number",
      "rooms:number",
      "price:number",
      "color",
      "isServiceApartment:boolean",
      "isOffice:boolean",
    ],
  },
  "invoices": {"name": "Invoices", "path": "/dashboard/billing/invoice", "state": "Unpaid", "columns": ["unitId", "residentId", "issueDate:date", "dueDate!:date", "note", "items!:json", "amount:number"]},
  "payments": {"name": "Payments", "path": "/dashboard/billing/payments", "state": "Completed", "columns": ["invoiceId", "maintenanceFeeId", "utilityBillId", "residentId", "paymentMethodId", "amount!:number", "date:date", "reference", "note"]},
  "utility-bills": {"name": "Utility bills", "path": "/dashboard/billing/utilities", "state": "Unpaid", "columns": ["typeId", "unitId", "reading:number", "amount!:number", "month!", "dueDate!:date"]},
  "internet-bills": {"name": "Internet bills", "path": "/dashboard/billing/internet", "state": "Unpaid", "columns": ["unitId!", "amount!:number", "month!", "dueDate!:date"]},
  "entertainment-bills": {"name": "Entertainment bills", "path": "/dashboard/billing/entertainment", "state": "Unpaid", "columns": ["unitId!", "amount!:number", "month!", "dueDate!:date"]},
  "financial-reports": {"name": "Financial reports", "path": "/dashboard/billing/reports", "state": "Draft", "columns": ["name!", "type!", "periodStart:date", "periodEnd:date", "summary:json", "generatedBy"]},
  "maintenance-requests": {"name": "Service requests", "path": "/dashboard/maintenance", "state": "Pending", "columns": ["unitId", "category!", "categories:json", "declineReason", "description!", "priority", "date:date", "cost:number"]},
  "work-orders": {"name": "Work orders", "path": "/dashboard/maintenance/orders", "state": "Pending", "columns": ["requestId", "task!", "location!", "category", "department", "staffId", "staffIds:json", "technicianId", "followUpOfId", "complaintReason", "priority", "date:date", "cost:number"]},
  vehicles: {
    name: "Vehicle registration",
    path: "/dashboard/parking/registration",
    state: "Active",
    columns: [
      "ownerName!",
      "role",
      "unitId",
      "plateNumber!",
      "model",
      "slotId",
    ],
  },
  shifts: {
    name: "Staff shifts",
    path: "/dashboard/staff/shift",
    state: "Scheduled",
    columns: ["staffId!", "date!:date", "startTime!", "endTime!"],
  },
  "guest-parking": {
    name: "Guest parking",
    path: "/dashboard/parking/guest",
    state: "Active",
    columns: [
      "guestName!",
      "hostUnitId",
      "plateNumber!",
      "slot",
      "arrival",
      "departure",
    ],
  },
  announcements: {
    name: "Announcements",
    path: "/dashboard/announcements",
    state: "Active",
    columns: ["title!", "content!", "priority", "date:date"],
  },
  notices: {
    name: "Notices",
    path: "/dashboard/communication/notices",
    state: "Active",
    columns: ["title!", "content", "audience", "date:date", "expiresAt:date"],
  },
  feedback: {
    name: "Feedback",
    path: "/dashboard/communication/feedback",
    state: "Pending",
    columns: ["residentId", "unitId", "subject!", "message", "date"],
  },
  broadcasts: {
    name: "Broadcast records",
    path: "/dashboard/communication/broadcast",
    state: "Draft",
    columns: ["title!", "message", "channel", "audience", "sentAt"],
  },
  "resident-types": lookup("Resident types", "resident-type"),
  "staff-types": lookup("Staff types", "staff-type"),
  "document-types": lookup("Document types", "document-type"),
  "payment-types": lookup("Payment types", "payment-type"),
  "request-types": lookup("Request types", "request-type", ["category"]),
  "utility-bill-types": lookup("Utility bill types", "utility-bills-type", [
    "unit",
    "rate:number",
  ]),
  "payment-methods": {
    name: "Payment methods",
    path: "/dashboard/master-setting/payment-method",
    state: "Active",
    columns: ["name!", "type!", "account", "logo"],
  },
};
export const nativeId = (resource: string) => "builtin:" + resource;
export function nativeResource(id: string) {
  const resource = id.startsWith("builtin:") ? id.slice(8) : "";
  return Object.hasOwn(nativeSources, resource) ? resource : undefined;
}
export const computedColumns:Record<string, string[]> = {invoices:["amount"],"financial-reports":["summary","generatedBy"]};
export function nativeColumns(resource: string) {
  return nativeSources[resource].columns.map((spec) => {
    const [name, type = "text"] = spec.replace("!", "").split(":");
    const key = name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
    const form = forms[resource]?.fields.find((field) => field.name === name);
    return {
      name,
      key,
      computed:computedColumns[resource]?.includes(name) ?? false,
      storage: type,
      type:
        type === "json"
          ? "text"
          : type === "boolean"
            ? "select"
            : form?.type === "select" && form.options?.length
              ? "select"
              : type,
      options: type === "boolean" ? ["true", "false"] : (form?.options ?? []),
      input: type === "json" ? "textarea" : form?.type,
      relation: form?.resource,
      required: spec.includes("!"),
      label:
        form?.label ?? key[0].toUpperCase() + key.slice(1).replaceAll("-", " "),
    };
  });
}
export function nativeTemplate(resource: string): ModuleDefinition {
  const source = nativeSources[resource];
  return moduleDefinition.parse({
    name: source.name,
    enabled: true,
    initialState: source.state,
    fields: nativeColumns(resource),
    charts: [{ ...defaultModuleChart }],
    grants: [],
    workflows: [],
  });
}
export function validateNativeDefinition(
  resource: string,
  definition: ModuleDefinition,
) {
  if (definition.workflows.some((step) => step.key === "delete"))
    throw new Error("Delete is reserved for record removal.");
  for (const col of nativeColumns(resource)) {
    if(col.computed && definition.workflows.some(w=>w.updateField===col.key)) throw new Error("Workflow cannot overwrite a calculated field");
    const field = definition.fields.find((f) => f.key === col.key);
    if (
      !field ||
      field.type !== col.type ||
      (col.required && !field.required)
    ) {
      throw new Error("Keep the native field and its storage type: " + col.key);
    }
  }
  if (
    definition.fields.some((f) =>
      ["id", "code", "status", "state", "version"].includes(f.key),
    )
  )
    throw new Error(
      "Record identifiers and workflow state are managed separately.",
    );
}
