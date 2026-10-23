import assert from "node:assert/strict";
import { test } from "node:test";
import { staffAssignmentOptions } from "../src/lib/client/staff-assignment";

test("only active staff with mobile access can be selected for maintenance", () => {
  const options = staffAssignmentOptions([
    { id: "ready", name: "Ready", role: "Technician", status: "Active", mobileAccess: "Enabled" },
    { id: "unconfigured", name: "Unconfigured", status: "Active", mobileAccess: "Not set" },
    { id: "inactive", name: "Inactive", status: "Inactive", mobileAccess: "Enabled" },
    { id: "leave", name: "On leave", status: "On Leave", mobileAccess: "Enabled" },
  ]);
  assert.deepEqual(options.filter((option) => !option.disabled).map((option) => option.value), ["ready"]);
  assert.equal(options[0].label, "Ready (Technician)");
  assert.match(options[1].label, /Mobile password not set/);
  assert.match(options[2].label, /Status: Inactive/);
  assert.match(options[3].label, /Status: On Leave/);
});

test("an existing ineligible assignment stays visible with its reason", () => {
  const [option] = staffAssignmentOptions([{ id: "current", name: "Current staff", role: "-", status: "Active" }]);
  assert.equal(option.value, "current");
  assert.equal(option.disabled, true);
  assert.equal(option.label, "Current staff — Mobile password not set");
  assert.deepEqual(staffAssignmentOptions([]), []);
});
