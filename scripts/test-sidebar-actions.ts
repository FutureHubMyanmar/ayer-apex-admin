import assert from "node:assert/strict";
import { test } from "node:test";
import { actionKey, decisionAction, pageResource } from "../src/lib/page-actions";
import { sidebarDraft } from "../src/lib/sidebar-grants";

test("granting one menu opens its section and keeps new sibling links hidden", () => {
  const rules = {
    property: { key: "property", requires: ["property"] },
    units: { key: "units", parent: "property", requires: ["property"] },
    towers: { key: "towers", parent: "property", requires: ["property"] },
  };
  const denied = actionKey("units", "delete");
  const state = sidebarDraft({ permissions: [], hidden: [denied] }, rules, { units: true });
  assert.deepEqual([...state.permissions], ["property"]);
  assert.deepEqual(state.hidden, new Set([denied, "towers"]));
});

test("workflow decisions are independent from editing an already approved record", () => {
  assert.equal(decisionAction("visitor-approvals", { status: "Approved" }, "Pending"), "approve");
  assert.equal(decisionAction("visitor-approvals", { status: "Approved" }, "Approved"), undefined);
  assert.equal(decisionAction("gym-bookings", { status: "Cancelled" }, "Confirmed"), "reject");
  assert.equal(decisionAction("payments", { status: "Failed" }, "Pending"), "reject");
});

test("visitor reporting and approval forms use their respective permission settings", () => {
  assert.equal(pageResource("/dashboard/overview/visitors"), "visitors-overview");
  assert.equal(pageResource("/dashboard/resource-form/visitor-approvals"), "visitor-approvals");
});
