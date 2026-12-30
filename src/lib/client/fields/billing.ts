import type { ResourceForm } from "./types";

const BILL_STATUS = ["Unpaid", "Paid", "Overdue", "Cancelled"];
const billingMonthField: ResourceForm["fields"][number] = {
  name: "month", label: "Billing Month", type: "month", required: true, placeholder: "Select month",
};

const monthlyBillFields: ResourceForm["fields"] = [
  { name: "unitId", label: "Unit", type: "relation", resource: "units", required: true },
  { name: "amount", label: "Amount", type: "money", required: true },
  billingMonthField,
  { name: "dueDate", label: "Due Date", type: "date", required: true },
  { name: "status", label: "Status", type: "select", options: BILL_STATUS, default: "Unpaid" },
];

export const billingForms: Record<string, ResourceForm> = {
  residents: {
    title: "Resident",
    fields: [
      { name: "name", label: "Full Name", type: "text", required: true, span: 4 },
      { name: "unitId", label: "Unit", type: "relation", resource: "units", span: 4 },
      { name: "residentTypeId", label: "Resident Type", type: "relation", resource: "resident-types", span: 4 },
      { name: "phone", label: "Phone", type: "text", span: 4 },
      { name: "email", label: "Email", type: "email", span: 4 },
      { name: "nrc", label: "NRC / ID", type: "text", span: 4 },
      { name: "moveInDate", label: "Move-in Date", type: "date", span: 4 },
      { name: "moveOutDate", label: "Move-out Date", type: "date", span: 4 },
      { name: "status", label: "Status", type: "select", options: ["Active", "Inactive", "Moved Out"], default: "Active", span: 4 },
      { name: "appPassword", label: "Mobile App Password", type: "password" },
      { name: "revokeApp", label: "Turn off mobile app access", type: "switch" },
    ],
  },
  "family-members": {
    title: "Family Member",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "relation", label: "Relation", type: "select", options: ["Spouse", "Son", "Daughter", "Father", "Mother", "Brother", "Sister", "Relative", "Other"], required: true },
      { name: "residentId", label: "Primary Resident", type: "relation", resource: "residents", required: true },
      { name: "age", label: "Age", type: "number" },
      { name: "phone", label: "Phone", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["Active", "Inactive"] },
    ],
  },
  "move-requests": {
    title: "Move Request",
    fields: [
      { name: "type", label: "Type", type: "select", options: ["Move In", "Move Out"], required: true },
      { name: "residentName", label: "Resident Name", type: "text", required: true },
      { name: "phone", label: "Phone", type: "text" },
      { name: "unitId", label: "Unit", type: "relation", resource: "units", required: true },
      { name: "date", label: "Date", type: "date", required: true, default: null },
      { name: "status", label: "Status", type: "select", options: ["Pending", "Approved", "Completed", "Rejected"] },
      { name: "remark", label: "Remark", type: "textarea", span: 12 },
    ],
  },
  invoices: {
    title: "Invoice",
    fields: [
      { name: "unitId", label: "Unit", type: "relation", resource: "units", required: true },
      { name: "residentId", label: "Resident (defaults to unit's resident)", type: "relation", resource: "residents", placeholder: "Select resident" },
      { name: "issueDate", label: "Issue Date", type: "date", required: true, default: null, span: 4 },
      { name: "dueDate", label: "Due Date", type: "date", required: true, default: null, span: 4 },
      { name: "status", label: "Status", type: "select", options: BILL_STATUS, span: 4 },
      { name: "items", label: "Line Items", type: "items", span: 12 },
      { name: "note", label: "Note", type: "textarea", span: 12 },
    ],
  },
  "maintenance-fees": {
    title: "Maintenance Fee",
    fields: monthlyBillFields,
  },
  "internet-bills": { title: "Internet Bill", fields: monthlyBillFields },
  "entertainment-bills": { title: "Entertainment Bill", fields: monthlyBillFields },
  "utility-bills": {
    title: "Utility Bill",
    fields: [
      { name: "typeId", label: "Utility Type", type: "relation", resource: "utility-bill-types", required: true },
      { name: "unitId", label: "Unit", type: "relation", resource: "units", required: true },
      { name: "reading", label: "Meter Reading", type: "number" },
      { name: "amount", label: "Amount (blank = reading × rate)", type: "money" },
      billingMonthField,
      { name: "dueDate", label: "Due Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: BILL_STATUS, default: "Unpaid" },
    ],
  },
  "late-fees": {
    title: "Late Fee",
    fields: [
      { name: "invoiceId", label: "Original Invoice", type: "relation", resource: "invoices", required: true },
      { name: "amount", label: "Amount", type: "money", required: true },
      { name: "daysLate", label: "Days Late (blank = auto)", type: "number" },
      { name: "status", label: "Status", type: "select", options: ["Unpaid", "Paid", "Waived"], default: "Unpaid" },
    ],
  },
  payments: {
    title: "Payment",
    fields: [
      { name: "invoiceId", label: "Invoice", type: "relation", resource: "invoices" },
      { name: "maintenanceFeeId", label: "Maintenance Fee", type: "relation", resource: "maintenance-fees" },
      { name: "utilityBillId", label: "Utility Bill", type: "relation", resource: "utility-bills" },
      { name: "residentId", label: "Resident (defaults to invoice's)", type: "relation", resource: "residents" },
      { name: "amount", label: "Amount", type: "money", required: true },
      { name: "paymentTypeId", label: "Payment Type", type: "masterType" },
      { name: "customValues", label: "Custom fields", type: "customValues", span: 12 },
      { name: "paymentMethodId", label: "Payment Method", type: "relation", resource: "payment-methods" },
      { name: "date", label: "Payment Date", type: "date", required: true },
      { name: "reference", label: "Reference / Transaction No.", type: "text" },
      { name: "note", label: "Note", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["Completed", "Pending", "Failed", "Refunded"], default: "Completed" },
    ],
  },
  refunds: {
    title: "Refund",
    fields: [
      { name: "unitId", label: "Unit", type: "relation", resource: "units" },
      { name: "residentId", label: "Resident", type: "relation", resource: "residents" },
      { name: "amount", label: "Amount", type: "money", required: true },
      { name: "reason", label: "Reason", type: "text", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: ["Pending", "Approved", "Completed", "Rejected"], default: "Pending" },
    ],
  },
  expenses: {
    title: "Expense",
    fields: [
      { name: "category", label: "Category", type: "select", options: ["Maintenance", "Cleaning", "Utilities", "Security", "Salaries", "Marketing", "Supplies", "Insurance", "Other"], required: true },
      { name: "description", label: "Description", type: "text", required: true },
      { name: "vendor", label: "Vendor", type: "text" },
      { name: "amount", label: "Amount", type: "money", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: ["Pending", "Approved", "Paid", "Cancelled"], default: "Pending" },
    ],
  },
  "financial-reports": {
    title: "Financial Report",
    fields: [
      { name: "name", label: "Report Name", type: "text", required: true },
      { name: "type", label: "Type", type: "select", options: ["Monthly", "Quarterly", "Annual", "Ad-hoc"], required: true },
      { name: "periodStart", label: "Period Start", type: "date" },
      { name: "periodEnd", label: "Period End", type: "date" },
      { name: "status", label: "Status", type: "select", options: ["Draft", "Published"], default: "Draft" },
    ],
  },
};
