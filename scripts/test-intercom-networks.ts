import { test } from "node:test";
import assert from "node:assert/strict";
import { pilotNetworks } from "./intercom-networks";

test("only approved routed clients join the original pilot network", () => {
  assert.equal(pilotNetworks()("192.168.100.25"), false);
  const check = pilotNetworks("192.168.100.25, 10.10.20.0/24,172.20.0.4");
  for (const ip of ["192.168.16.137", "192.168.100.25", "10.10.20.250", "172.20.0.4"]) assert.ok(check(ip));
  for (const ip of ["192.168.100.26", "10.10.21.2", "172.20.0.5", "127.0.0.1", ""]) assert.ok(!check(ip));
});

test("public addresses, overly broad networks and malformed entries are rejected", () => {
  for (const value of ["0.0.0.0/0", "192.168.0.0/15", "172.16.0.0/11", "10.0.0.0/7", "1.1.1.1", "x", "10.0.0.1/33"]) {
    assert.throws(() => pilotNetworks(value));
  }
});
