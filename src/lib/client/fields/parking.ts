import type { ResourceForm } from "./types";

export const parkingForms: Record<string, ResourceForm> = {
  "parking-slots": {
    title: "Parking Slot",
    fields: [
      { name: "code", label: "Slot Number", type: "text", required: true, placeholder: "P-101" },
      { name: "zone", label: "Zone", type: "text", required: true, placeholder: "Zone A" },
      { name: "type", label: "Type", type: "select", options: ["Resident", "Guest", "Staff", "EV", "Handicap"], default: "Resident" },
      { name: "status", label: "Status", type: "select", options: ["Available", "Occupied", "Reserved", "Maintenance"], default: "Available" },
      { name: "unitId", label: "Assigned Unit", type: "relation", resource: "units" },
      { name: "monthlyFee", label: "Monthly Fee", type: "money", default: 0 },
    ],
  },
  vehicles: {
    title: "Vehicle",
    fields: [
      { name: "ownerName", label: "Owner Name", type: "text", required: true },
      { name: "role", label: "Owner Role", type: "select", options: ["Resident", "Staff", "Visitor"], default: "Resident" },
      { name: "unitId", label: "Unit", type: "relation", resource: "units" },
      { name: "plateNumber", label: "Plate Number", type: "text", required: true, placeholder: "YGN 1A-1234" },
      { name: "model", label: "Model", type: "text" },
      { name: "slotId", label: "Parking Slot", type: "relation", resource: "parking-slots" },
      { name: "status", label: "Status", type: "select", options: ["Active", "Inactive", "Pending"], default: "Active" },
    ],
  },
  "guest-parking": {
    title: "Guest Parking",
    fields: [
      { name: "guestName", label: "Guest Name", type: "text", required: true },
      { name: "hostUnitId", label: "Host Unit", type: "relation", resource: "units", required: true },
      { name: "plateNumber", label: "Plate Number", type: "text", required: true },
      { name: "slot", label: "Slot", type: "text", placeholder: "G-01" },
      { name: "arrival", label: "Arrival", type: "datetime", required: true },
      { name: "departure", label: "Departure", type: "datetime" },
      { name: "status", label: "Status", type: "select", options: ["Active", "Departed", "Overstay"], default: "Active" },
    ],
  },
  "parking-fees": {
    title: "Parking Fee",
    fields: [
      { name: "vehicleId", label: "Vehicle", type: "relation", resource: "vehicles", required: true },
      { name: "slotId", label: "Slot (defaults to vehicle's)", type: "relation", resource: "parking-slots" },
      { name: "type", label: "Type", type: "select", options: ["Monthly", "Guest", "Hourly", "Penalty"], default: "Monthly" },
      { name: "amount", label: "Amount", type: "money", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: ["Unpaid", "Paid", "Overdue"], default: "Unpaid" },
    ],
  },
};
