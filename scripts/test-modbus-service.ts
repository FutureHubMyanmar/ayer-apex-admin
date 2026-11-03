import assert from "node:assert/strict";
import net from "node:net";
import { performance } from "node:perf_hooks";
import { test, type TestContext } from "node:test";
import { setCoilAndVerify } from "../src/lib/server/modbus-service";

async function mockController(t: TestContext, failCoil?: number) {
  const writes: { coil: number; receivedAt: number; completedAt: number }[] = [];
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    let pending = Buffer.alloc(0);
    let state = false;
    let command: (typeof writes)[number];

    socket.on("data", (data) => {
      pending = Buffer.concat([pending, data]);
      // Both FC05 and FC01 requests in these tests contain 12 bytes.
      while (pending.length >= 12) {
        const frame = pending.subarray(0, 12);
        pending = pending.subarray(12);
        if (frame[7] === 0x05) {
          command = {
            coil: frame.readUInt16BE(8),
            receivedAt: performance.now(),
            completedAt: 0,
          };
          writes.push(command);
          state = frame.readUInt16BE(10) === 0xff00;
          if (command.coil === failCoil) {
            const response = Buffer.alloc(9);
            frame.copy(response, 0, 0, 7);
            response.writeUInt16BE(3, 4);
            response[7] = 0x85;
            response[8] = 0x02; // Illegal data address.
            command.completedAt = performance.now();
            socket.write(response);
          } else {
            socket.write(frame);
          }
        } else if (frame[7] === 0x01) {
          const response = Buffer.alloc(10);
          frame.copy(response, 0, 0, 7);
          response.writeUInt16BE(4, 4);
          response[7] = 0x01;
          response[8] = 1;
          response[9] = state ? 1 : 0;
          command.completedAt = performance.now();
          socket.write(response);
        }
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
  const address = server.address() as net.AddressInfo;
  const controller = { id: t.name, ip: "127.0.0.1", port: address.port, unitId: 1 };
  const send = (coil: number, on: boolean, id = controller.id) =>
    setCoilAndVerify({ ...controller, id }, { id: `device-${coil}`, coilAddress: coil }, on);
  return { writes, send };
}

test("rapid device commands run in order with a cooldown after verification", async (t) => {
  const { writes, send } = await mockController(t);
  const results = await Promise.all([send(0, true), send(1, false), send(2, true)]);
  assert.deepEqual(results.map((result) => result.status), ["succeeded", "succeeded", "succeeded"]);
  assert.deepEqual(results.map((result) => result.actualState), [true, false, true]);
  assert.deepEqual(writes.map((write) => write.coil), [0, 1, 2]);
  for (let i = 1; i < writes.length; i++) {
    const gap = writes[i].receivedAt - writes[i - 1].completedAt;
    // Allow minor timer rounding while detecting a missing 100ms cooldown.
    assert.ok(gap >= 90, `Expected cooldown between commands, received ${gap}ms`);
  }
});

test("a failed command still leaves a cooldown before the next device command", async (t) => {
  const { writes, send } = await mockController(t, 0);
  const [failed, succeeded] = await Promise.all([send(0, true), send(1, true)]);
  assert.equal(failed.status, "unknown");
  assert.match(failed.error ?? "", /Modbus Exception/);
  assert.equal(succeeded.status, "succeeded");
  assert.ok(writes[1].receivedAt - writes[0].completedAt >= 90);
});

test("a controller cooldown does not block commands to a different controller", async (t) => {
  const { writes, send } = await mockController(t);
  assert.equal((await send(0, true)).status, "succeeded");
  const queued = send(1, true);
  assert.equal((await send(2, true, `${t.name}-other`)).status, "succeeded");
  assert.equal((await queued).status, "succeeded");
  assert.deepEqual(writes.map((write) => write.coil), [0, 2, 1]);
});
