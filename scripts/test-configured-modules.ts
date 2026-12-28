import assert from "node:assert/strict";
import test from "node:test";
import { allowedModuleAction, moduleDefinition, parseModuleValues } from "../src/lib/configured-modules";

const actor = { id: "user-1", roleId: "reviewer", department: "North" };
const definition = moduleDefinition.parse({
  name: "Leave", enabled: true, initialState: "Draft",
  fields: [{ key: "days", label: "Days", type: "number", required: true }],
  workflows: [{ key: "approve", label: "Approve", from: "Draft", to: "Approved" }],
  grants: [
    { roleId: "reviewer", action: "view", scope: "own" },
    { roleId: "reviewer", action: "view", scope: "cross", departments: ["South"] },
    { roleId: "reviewer", action: "approve", scope: "custom", conditions: [{ field: "days", equals: 2 }] },
  ],
});
const record = { ownerId: "user-2", department: "North", state: "Draft", values: { days: 3 } };

test("actions keep their own scopes and disabled modules deny every action", () => {
  assert.equal(allowedModuleAction(definition, actor, "view", record), false);
  assert.equal(allowedModuleAction(definition, actor, "view", { ...record, ownerId: actor.id }), true);
  const cross = { ...record, department: "South" };
  assert.equal(allowedModuleAction(definition, actor, "view", cross), true);
  assert.equal(allowedModuleAction(definition, actor, "approve", cross), false);
  assert.equal(allowedModuleAction(definition, actor, "approve", { ...cross, values: { days: 2 } }), true);
  assert.equal(allowedModuleAction(definition, { ...actor, roleId: null }, "view", cross), false);
  assert.equal(allowedModuleAction({ ...definition, enabled: false }, actor, "view", cross), false);
});
test("validate stored field types, custom grants and creator field permissions before use", () => {
  assert.deepEqual(parseModuleValues(definition, { days: 3 }), { days: 3 });
  assert.throws(() => parseModuleValues(definition, { days: "3" }));
  assert.throws(() => parseModuleValues(definition, { days: 3, hidden: "value" }));
  assert.throws(() => moduleDefinition.parse({ ...definition, grants: [{ roleId: "reviewer", action: "view", scope: "custom", conditions: [] }] }));
  assert.throws(() => moduleDefinition.parse({ ...definition, fields: [{ ...definition.fields[0], readRoles: ["manager"] }],
    grants: [{ roleId: "reviewer", action: "create", scope: "own" }] }));
});

test("mapped owner and department fields use record values, and workflow assignments are validated", () => {
  const scoped = moduleDefinition.parse({ ...definition,
    fields:[...definition.fields, {key:"assignee",label:"Assignee",type:"text",required:false}, {key:"team",label:"Team",type:"text",required:false}],
    ownerField:"assignee", departmentField:"team",
  });
  assert.equal(allowedModuleAction(scoped, actor, "view", {...record,ownerId:actor.id}),false);
  assert.equal(allowedModuleAction(scoped, actor, "view", {...record,values:{assignee:actor.id}}),true);
  assert.equal(allowedModuleAction(scoped, actor, "view", {...record,values:{team:"South"}}),true);
  assert.throws(() => moduleDefinition.parse({...scoped,workflows:[{...scoped.workflows[0],updateField:"days",updateValue:"two"}]}));
});
