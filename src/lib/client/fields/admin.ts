import { dashboardPermissions } from "../../dashboard-builder/permissions";
import type { ResourceForm } from "./types";

export const PERMISSIONS = [
  "property", "residents", "billing", "maintenance", "parking", "visitors",
  "amenities", "communication", "staff", "documents", "reports", "settings", "users",
  ...Object.keys(dashboardPermissions),
];

export const adminForms: Record<string, ResourceForm> = {
  announcements: {
    title: "Announcement",
    fields: [
      { name: "title", label: "Title", type: "text", required: true, span: 12 },
      { name: "priority", label: "Priority", type: "select", options: ["Low", "Medium", "High"], default: "Medium" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: ["Active", "Archived"], default: "Active" },
      { name: "content", label: "Content", type: "textarea", required: true, span: 12 },
    ],
  },
  notices: {
    title: "Notice",
    fields: [
      { name: "title", label: "Title", type: "text", required: true, span: 12 },
      { name: "audience", label: "Audience", type: "select", options: ["All Residents", "Owners", "Tenants", "Staff", "Building A", "Building B"], default: "All Residents" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "expiresAt", label: "Expires", type: "date" },
      { name: "status", label: "Status", type: "select", options: ["Active", "Expired", "Draft"], default: "Active" },
      { name: "content", label: "Content", type: "textarea", span: 12 },
    ],
  },
  broadcasts: {
    title: "Broadcast",
    fields: [
      { name: "title", label: "Title", type: "text", required: true, span: 12 },
      { name: "channel", label: "Channel", type: "select", options: ["SMS", "Email", "Push", "Viber"], default: "SMS" },
      { name: "audience", label: "Audience", type: "select", options: ["All Residents", "Owners", "Tenants", "Staff", "Building A", "Building B"], default: "All Residents" },
      { name: "status", label: "Status", type: "select", options: ["Draft", "Scheduled", "Sent", "Failed"], default: "Draft" },
      { name: "sentAt", label: "Send At", type: "datetime" },
      { name: "message", label: "Message", type: "textarea", span: 12 },
    ],
  },
  feedback: {
    title: "Feedback",
    fields: [
      { name: "residentId", label: "Resident", type: "relation", resource: "residents", required: true },
      { name: "unitId", label: "Unit (defaults to resident's)", type: "relation", resource: "units" },
      { name: "subject", label: "Subject", type: "text", required: true },
      { name: "date", label: "Date", type: "datetime", required: true },
      { name: "status", label: "Status", type: "select", options: ["Pending", "In Progress", "Resolved"], default: "Pending" },
      { name: "message", label: "Message", type: "textarea", span: 12 },
    ],
  },
  staff: {
    title: "Employee",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "email", label: "Login Email", type: "email", required: true },
      { name: "phone", label: "Phone", type: "text" },
      { name: "mobilePassword", label: "Login Password", type: "password", required: true, placeholder: "At least 6 characters" },
      { name: "roleId", label: "Role", type: "relation", resource: "roles", required: true },
      { name: "staffTypeId", label: "Staff Type", type: "relation", resource: "staff-types" },
      { name: "position", label: "Position", type: "text" },
      { name: "department", label: "Department", type: "select", options: ["Management", "Security", "Maintenance", "Cleaning", "Front Desk", "Finance"] },
      { name: "joinDate", label: "Join Date", type: "date" },
      { name: "status", label: "Status", type: "select", options: ["Active", "On Leave", "Inactive", "Resigned"], default: "Active" },
    ],
  },
  attendance: {
    title: "Attendance",
    fields: [
      { name: "staffId", label: "Staff", type: "relation", resource: "staff", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "checkIn", label: "Check-in", type: "time" },
      { name: "checkOut", label: "Check-out", type: "time" },
      { name: "status", label: "Status", type: "select", options: ["Present", "Late", "Absent", "On Leave"], default: "Present" },
    ],
  },
  shifts: {
    title: "Shift",
    fields: [
      { name: "staffId", label: "Staff", type: "relation", resource: "staff", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "startTime", label: "Start Time", type: "time", required: true },
      { name: "endTime", label: "End Time", type: "time", required: true },
      { name: "status", label: "Status", type: "select", options: ["Scheduled", "In Progress", "Completed", "Missed"], default: "Scheduled" },
    ],
  },
  documents: {
    title: "Document",
    fields: [
      { name: "name", label: "Document Name", type: "text", required: true },
      { name: "documentTypeId", label: "Document Type", type: "relation", resource: "document-types" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: ["Active", "Archived", "Expired"], default: "Active" },
      { name: "fileId", label: "File", type: "file", span: 12 },
      { name: "remark", label: "Remark", type: "textarea", span: 12 },
    ],
  },
  users: {
    title: "User",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "password", label: "Password (leave blank to keep)", type: "password" },
      { name: "roleId", label: "Role", type: "relation", resource: "roles", required: true },
      { name: "status", label: "Status", type: "select", options: ["Active", "Pending", "Inactive", "Suspended"], default: "Active" },
    ],
  },
  panoramas: {
    title: "360° Photo",
    fields: [
      { name: "title", label: "Title", type: "text", required: true, placeholder: "Living room" },
      { name: "unitId", label: "Unit (optional)", type: "relation", resource: "units" },
      { name: "buildingId", label: "Building (for lobby, rooftop...)", type: "relation", resource: "buildings" },
      { name: "fileId", label: "360° photo (equirectangular JPG, 2:1 ratio)", type: "file", required: true, span: 12 },
      { name: "description", label: "Description", type: "textarea", span: 12 },
    ],
  },
  roles: {
    title: "Role",
    fields: [
      { name: "name", label: "Role Name", type: "text", required: true },
      { name: "profileKind", label: "Profile created with new users", type: "select", options: ["Automatic", "User", "Resident", "Employee"], default: "Automatic", required: true },
      { name: "status", label: "Status", type: "select", options: ["Active", "Inactive"], default: "Active" },
      { name: "description", label: "Description", type: "textarea", span: 12 },
      { name: "permissions", label: "Permissions", type: "tags", options: PERMISSIONS, span: 12, default: [] },
    ],
  },
};
