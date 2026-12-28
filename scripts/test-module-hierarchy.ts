import assert from "node:assert/strict";
import test from "node:test";
import { validParent, moduleBranches } from "../src/lib/module-hierarchy";

test("parents must already exist and cannot be the module or its descendants", () => {
  const parents = new Map<string,string | undefined>([["desk",undefined],["requests","desk"],["repairs","requests"]]);
  assert.equal(validParent("new","desk",parents),true);
  for(const id of ["desk","requests","repairs","missing"]) assert.equal(validParent("desk",id,parents),false);
});

test("published navigation nests visible descendants and keeps independently granted children reachable", () => {
  const links = [{id:"repairs",name:"Repairs",parentId:"requests"},{id:"desk",name:"Desk"},{id:"requests",name:"Requests",parentId:"desk"}];
  const [root] = moduleBranches(links);
  assert.equal(root.id,"desk");
  assert.equal(root.children[0].children[0].id,"repairs");
  assert.equal(moduleBranches(links.slice(0,1))[0].id,"repairs");
});
