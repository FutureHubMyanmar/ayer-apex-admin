import type { ResourceForm } from "./types";

const COLORS = ["blue", "teal", "green", "cyan", "indigo", "violet", "orange", "red", "pink", "gray"];
const ACTIVE = ["Active", "Inactive"];

export const propertyForms: Record<string, ResourceForm> = {
  buildings: {
    title: "Building",
    fields: [
      { name: "name", label: "Building Name", type: "text", required: true },
      { name: "status", label: "Status", type: "select", options: ["Active", "Under Maintenance", "Inactive"], default: "Active" },
      { name: "manager", label: "Building Manager", type: "text" },
      { name: "constructionYear", label: "Construction Year", type: "number" },
      { name: "address", label: "Address", type: "textarea", span: 12 },
      { name: "color", label: "Color", type: "select", options: COLORS, default: "blue" },
    ],
  },
  floors: {
    title: "Floor",
    fields: [
      { name: "buildingId", label: "Building", type: "relation", resource: "buildings", required: true },
      { name: "name", label: "Floor Name", type: "text", required: true, placeholder: "Floor 1" },
      { name: "level", label: "Level", type: "number", default: 1 },
      { name: "type", label: "Type", type: "select", options: ["Residential", "Premium", "Commercial", "Parking", "Common"], default: "Residential" },
    ],
  },
  units: {
    title: "Unit",
    fields: [
      { name: "unitNumber", label: "Unit Number", type: "text", required: true, placeholder: "A-101" },
      { name: "floorId", label: "Floor", type: "relation", resource: "floors" },
      { name: "buildingId", label: "Building", type: "relation", resource: "buildings" },
      { name: "unitTypeId", label: "Unit Type", type: "relation", resource: "unit-types" },
      { name: "bedrooms", label: "Bedrooms", type: "number", default: 1 },
      { name: "bathrooms", label: "Bathrooms", type: "number", default: 1 },
      { name: "size", label: "Size (sqft)", type: "number" },
      { name: "monthlyFee", label: "Monthly Fee", type: "money", default: 0 },
      { name: "status", label: "Status", type: "select", options: ["Available", "Occupied", "Maintenance", "Reserved"], default: "Available" },
    ],
  },
  facilities: {
    title: "Facility",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "location", label: "Location", type: "text" },
      { name: "openingTime", label: "Opening Time", type: "time" },
      { name: "closeTime", label: "Closing Time", type: "time" },
      { name: "capacity", label: "Capacity (persons)", type: "number" },
      { name: "status", label: "Status", type: "select", options: ["Open", "Closed", "Under Maintenance"], default: "Open" },
      { name: "color", label: "Color", type: "select", options: COLORS, default: "blue" },
      { name: "remark", label: "Remark", type: "textarea", span: 12 },
    ],
  },
  amenities: {
    title: "Amenity",
    fields: [
      { name: "title", label: "Name", type: "text", required: true },
      { name: "status", label: "Status", type: "select", options: ["Open", "Reserved", "Closed", "Maintenance"], default: "Open" },
      { name: "location", label: "Location", type: "text" },
      { name: "type", label: "Type", type: "select", options: ["Indoor", "Outdoor"], default: "Indoor" },
      { name: "capacity", label: "Capacity (people)", type: "number" },
      { name: "schedule", label: "Schedule", type: "text", placeholder: "06:00 - 22:00" },
      { name: "image", label: "Image URL", type: "text" },
      { name: "icon", label: "Icon", type: "select", options: ["pool", "gym", "bbq", "meeting", "event", "karaoke", "playground", "sports", "library", "cinema", "garden", "building"], default: "building" },
      { name: "color", label: "Color", type: "select", options: COLORS, default: "blue" },
      { name: "description", label: "Description", type: "textarea", span: 12 },
      { name: "rules", label: "Rules (press Enter after each)", type: "taglist", span: 12, default: [] },
    ],
  },

  // Master settings
  "unit-types": {
    title: "Unit Type",
    fields: [
      { name: "name", label: "Type Name", type: "text", required: true },
      { name: "size", label: "Average Size (sqft)", type: "number" },
      { name: "rooms", label: "Room Count", type: "number", default: 1 },
      { name: "price", label: "Base Price", type: "money", default: 0 },
      { name: "color", label: "Color", type: "select", options: COLORS, default: "blue" },
      { name: "isServiceApartment", label: "Service Apartment", description: "Developer-managed short or long stays.", type: "switch", default: false, span: 12 },
      { name: "isOffice", label: "Office", description: "Commercial tenancy with monthly or yearly contracts.", type: "switch", default: false, span: 12 },
    ],
  },
  "resident-types": lookup("Resident Type"),
  "staff-types": lookup("Staff Type"),
  "document-types": lookup("Document Type"),
  "payment-types": lookup("Payment Type"),
  "payment-methods": {
    title: "Payment Method",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "type", label: "Type", type: "select", options: ["Bank Transfer", "Mobile Wallet", "Cash", "Card"], required: true },
      { name: "account", label: "Account Number", type: "text" },
      { name: "status", label: "Status", type: "select", options: ACTIVE, default: "Active" },
      { name: "logo", label: "Logo URL", type: "text", span: 12 },
    ],
  },
  "utility-bill-types": {
    title: "Utility Bill Type",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "unit", label: "Measurement Unit", type: "text", placeholder: "kWh" },
      { name: "rate", label: "Rate per Unit", type: "money", default: 0 },
      { name: "status", label: "Status", type: "select", options: ACTIVE, default: "Active" },
      { name: "description", label: "Description", type: "textarea", span: 12 },
    ],
  },
  "request-types": {
    title: "Request Type",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "category", label: "Category", type: "select", options: ["Maintenance", "Service", "Complaint", "Administrative"], default: "Maintenance" },
      { name: "status", label: "Status", type: "select", options: ACTIVE, default: "Active" },
      { name: "description", label: "Description", type: "textarea", span: 12 },
    ],
  },
};

function lookup(title: string): ResourceForm {
  return {
    title,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "status", label: "Status", type: "select", options: ACTIVE, default: "Active" },
      { name: "description", label: "Description", type: "textarea", span: 12 },
    ],
  };
}
