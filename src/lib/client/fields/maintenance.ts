import type { ResourceForm } from "./types";

const PRIORITY = ["Low", "Medium", "High", "Urgent"];
const WORK_STATUS = ["Pending", "In Progress", "Completed", "Cancelled"];

export const maintenanceForms: Record<string, ResourceForm> = {
  technicians: {
    title: "Technician",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "specialty", label: "Specialty", type: "select", options: ["Plumbing", "Electrical", "HVAC", "General Repair", "Elevator", "Cleaning"], required: true },
      { name: "phone", label: "Phone", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["Available", "On Job", "Off Duty"], default: "Available" },
    ],
  },
  "maintenance-requests": {
    title: "Maintenance Request",
    fields: [
      { name: "unitId", label: "Unit", type: "relation", resource: "units", required: true },
      { name: "category", label: "Category", type: "select", options: ["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Cleaning", "Laundry", "Other"], required: true },
      { name: "priority", label: "Priority", type: "select", options: PRIORITY, default: "Medium" },
      { name: "status", label: "Status", type: "select", options: ["Open", ...WORK_STATUS], default: "Pending" },
      { name: "technicianId", label: "Assigned Technician", type: "relation", resource: "technicians" },
      { name: "staffId", label: "Assigned Staff (mobile app)", type: "relation", resource: "staff" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "cost", label: "Cost", type: "money" },
      { name: "description", label: "Description", type: "textarea", required: true, span: 12 },
    ],
  },
  "work-orders": {
    title: "Work Order",
    fields: [
      { name: "task", label: "Task", type: "text", required: true },
      { name: "location", label: "Location", type: "text", required: true },
      { name: "priority", label: "Priority", type: "select", options: PRIORITY, default: "Medium" },
      { name: "status", label: "Status", type: "select", options: WORK_STATUS, default: "Pending" },
      { name: "technicianId", label: "Technician", type: "relation", resource: "technicians" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "cost", label: "Cost", type: "money" },
    ],
  },
  "preventive-tasks": {
    title: "Preventive Task",
    fields: [
      { name: "equipment", label: "Equipment", type: "text", required: true },
      { name: "location", label: "Location", type: "text", required: true },
      { name: "frequency", label: "Frequency", type: "select", options: ["Weekly", "Monthly", "Quarterly", "Semi-Annually", "Annually"], required: true },
      { name: "nextDue", label: "Next Due", type: "date", required: true },
      { name: "lastService", label: "Last Service", type: "date" },
      { name: "assignedTo", label: "Assigned To (technician / vendor)", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["Scheduled", "Upcoming", "Overdue", "Completed", "Cancelled"], default: "Scheduled" },
      { name: "checklist", label: "Checklist (press Enter after each item)", type: "taglist", span: 12, default: [] },
      { name: "notes", label: "Description / Notes", type: "textarea", span: 12 },
    ],
  },
  complaints: {
    title: "Complaint",
    fields: [
      { name: "residentId", label: "Resident", type: "relation", resource: "residents", required: true },
      { name: "unitId", label: "Unit (defaults to resident's)", type: "relation", resource: "units" },
      { name: "subject", label: "Subject", type: "text", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: ["Pending", "In Progress", "Resolved", "Closed"], default: "Pending" },
      { name: "description", label: "Description", type: "textarea", span: 12 },
    ],
  },
};
