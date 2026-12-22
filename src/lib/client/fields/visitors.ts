import type { Field, ResourceForm } from "./types";
import { bookingStatuses } from "@/lib/amenity-booking-status";

const bookingFields = (extra: Field[]): Field[] => [
  { name: "residentId", label: "Resident", type: "relation", resource: "residents", required: true },
  { name: "unitId", label: "Unit (defaults to resident's)", type: "relation", resource: "units" },
  { name: "startAt", label: "Start", type: "datetime", required: true },
  { name: "endAt", label: "End", type: "datetime", required: true },
  ...extra,
  { name: "status", label: "Status", type: "select", options: [...bookingStatuses], default: "Pending" },
  { name: "note", label: "Note", type: "textarea", span: 12 },
];
const facilityField: Field = { name: "room", label: "Facility", type: "text" };

export const visitorForms: Record<string, ResourceForm> = {
  visitors: {
    title: "Visitor",
    fields: [
      { name: "name", label: "Visitor Name", type: "text", required: true },
      { name: "phone", label: "Phone", type: "text" },
      { name: "unitId", label: "Host Unit", type: "relation", resource: "units", required: true },
      { name: "type", label: "Type", type: "select", options: ["Guest", "Delivery", "Maintenance", "Service", "Family"], default: "Guest" },
      { name: "purpose", label: "Purpose", type: "text" },
      { name: "idType", label: "ID Type", type: "select", options: ["NRC", "Passport", "Driving License", "Other"] },
      { name: "idNumber", label: "ID Number", type: "text" },
      { name: "checkIn", label: "Check-in", type: "datetime", required: true },
      { name: "expectedOut", label: "Expected Out", type: "datetime" },
      { name: "checkOut", label: "Check-out", type: "datetime" },
      { name: "status", label: "Status", type: "select", options: ["Checked In", "Checked Out"], default: "Checked In" },
    ],
  },
  "visitor-passes": {
    title: "Visitor Pass",
    fields: [
      { name: "visitorName", label: "Visitor Name", type: "text", required: true, span: 4 },
      { name: "phone", label: "Phone", type: "text", span: 4 },
      { name: "hostUnitId", label: "Host Unit", type: "relation", resource: "units", required: true, span: 4 },
      { name: "vehicleNo", label: "Vehicle No.", type: "text", span: 4 },
      { name: "purpose", label: "Purpose", type: "text", span: 4 },
      { name: "type", label: "Pass Type", type: "select", options: ["Single Entry", "Multiple Entry", "Contractor"], span: 4 },
      { name: "validFrom", label: "Valid From", type: "date", required: true, default: null, span: 4 },
      { name: "validTo", label: "Valid To", type: "date", required: true, default: null, span: 4 },
      { name: "status", label: "Status", type: "select", options: ["Active", "Pending", "Expired", "Revoked"], span: 4 },
    ],
  },
  deliveries: {
    title: "Delivery",
    fields: [
      { name: "company", label: "Company", type: "text", required: true },
      { name: "driverName", label: "Driver Name", type: "text" },
      { name: "phone", label: "Driver Phone", type: "text" },
      { name: "unitId", label: "Unit", type: "relation", resource: "units", required: true },
      { name: "recipientName", label: "Recipient (defaults to resident)", type: "text" },
      { name: "item", label: "Item", type: "text", required: true },
      { name: "gate", label: "Gate", type: "select", options: ["Main Gate", "Back Gate", "Parking Gate"], default: "Main Gate" },
      { name: "arrival", label: "Arrival", type: "datetime", required: true },
      { name: "departure", label: "Departure", type: "datetime" },
      { name: "status", label: "Status", type: "select", options: ["Arrived", "Delivered", "Returned"], default: "Arrived" },
    ],
  },
  "visitor-approvals": {
    title: "Visitor Approval",
    fields: [
      { name: "visitorName", label: "Visitor Name", type: "text", required: true },
      { name: "hostUnitId", label: "Host Unit", type: "relation", resource: "units", required: true },
      { name: "gate", label: "Gate", type: "select", options: ["Main Gate", "Back Gate", "Parking Gate"], default: "Main Gate" },
      { name: "purpose", label: "Purpose", type: "text" },
      { name: "requestedAt", label: "Requested At", type: "datetime", required: true },
      { name: "notes", label: "Notes", type: "textarea", span: 12 },
      { name: "securityOfficer", label: "Security Officer", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["Pending", "Approved", "Rejected"], default: "Pending" },
    ],
  },
  "gym-bookings": { title: "Gym Booking", fields: bookingFields([facilityField, { name: "trainer", label: "Personal Trainer", type: "switch", default: false }]) },
  "pool-bookings": { title: "Pool Booking", fields: bookingFields([facilityField, { name: "guests", label: "Guests", type: "number", default: 0 }]) },
  "meeting-bookings": {
    title: "Meeting Room Booking",
    fields: bookingFields([{ name: "room", label: "Room", type: "select", options: ["Room A", "Room B", "Board Room"], required: true }]),
  },
  "event-bookings": { title: "Event Hall Booking", fields: bookingFields([facilityField, { name: "guests", label: "Guests", type: "number", default: 0 }]) },
  "bbq-bookings": { title: "BBQ Booking", fields: bookingFields([{ ...facilityField, default: "BBQ Area", required: true }, { name: "guests", label: "Guests", type: "number", default: 0 }]) },
};
