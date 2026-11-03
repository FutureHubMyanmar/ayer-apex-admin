import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UnitHoverCard } from "../src/components/three/unit-hover-card";
import type { SceneUnit } from "../src/components/three/types";

const unit: SceneUnit = {
  id: "unit-1", floorId: "floor-1", buildingName: "Building A", floorName: "Floor 1",
  unitNumber: "A-101", status: "Occupied", type: "2 Bedroom", size: 1100,
  bedrooms: 2, bathrooms: 2, monthlyFee: "$2,500.00", isServiceApartment: true, isOffice: false,
  layout: null,
  residents: [
    { id: "owner", name: "Owner One", phone: "091111111", type: "Owner" },
    { id: "tenant", name: "Tenant Two", phone: "092222222", type: "Tenant" },
  ],
  bills: [], totalDue: "$100.00", maintenance: [], complaints: [], panoramas: [],
  flags: { unpaid: 1, overdue: true, maintenance: 0, urgent: false, complaints: 0 },
};

test("hover card renders in an independent React root without QueryClientProvider", () => {
  const html = renderToStaticMarkup(createElement(UnitHoverCard, { unit, lang: "en", statusColor: "#123456" }));
  assert.match(html, /role="tooltip"/);
  for (const value of ["A-101", "Building A / Floor 1", "1,100 sqft", "Owner One", "Tenant Two", "$2,500.00", "Service Apartment", "#123456"]) {
    assert.ok(html.includes(value), `Missing tooltip value: ${value}`);
  }
});

test("the independent root uses the supplied Burmese language and handles missing room data", () => {
  const html = renderToStaticMarkup(createElement(UnitHoverCard, {
    unit: { ...unit, size: null, residents: [], isServiceApartment: false, isOffice: true },
    lang: "mm", statusColor: "#654321",
  }));
  for (const value of ["အကျယ်အဝန်း", "မသတ်မှတ်ရသေးပါ", "လက်ရှိနေထိုင်သူ မရှိပါ", "ရုံးခန်း", "နေထိုင်လျက်ရှိ", "#654321"]) {
    assert.ok(html.includes(value), `Missing translated tooltip value: ${value}`);
  }
});
