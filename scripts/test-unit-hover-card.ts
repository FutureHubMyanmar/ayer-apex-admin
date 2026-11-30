import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UnitExploreCard } from "../src/components/three/unit-explore-card";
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

const actions = { onExplore() {}, onClose() {} };

test("the hover preview offers Explore and shows only the unit overview", () => {
  const html = renderToStaticMarkup(createElement(UnitExploreCard, { unit, lang: "en", statusColor: "#123456", ...actions }));
  assert.match(html, /<aside aria-label="A-101"/);
  for (const value of ["Explore 3D Floor Plan", "Building A · Floor 1", "1,100 sqft", "$2,500.00", "#123456"]) {
    assert.ok(html.includes(value), `Missing preview value: ${value}`);
  }
  assert.doesNotMatch(html, /Owner One|Tenant Two|091111111|\$100\.00/);
});

test("the hover preview uses Burmese labels and omits unknown room area", () => {
  const html = renderToStaticMarkup(createElement(UnitExploreCard, {
    unit: { ...unit, size: null, residents: [], isServiceApartment: false, isOffice: true },
    lang: "mm", statusColor: "#654321", ...actions,
  }));
  for (const value of ["3D ကြမ်းခင်းပုံ ကြည့်ရန်", "လစဉ်ကြေး", "အိပ်ခန်း", "ရေချိုးခန်း", "#654321"]) {
    assert.ok(html.includes(value), `Missing translated preview value: ${value}`);
  }
  assert.doesNotMatch(html, /sqft/);
});
