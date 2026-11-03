/**
 * Modbus Device Service
 *
 * Implements safe command execution following industry standards:
 * 1. Per-controller queue & mutex with a 100ms cooldown between commands
 * 2. Function Code 05: Write Single Coil
 * 3. Function Code 01: Read Back Coils for live verification
 * 4. Categorized execution result:
 *    - "succeeded": Coil written and verified by read-back
 *    - "verification_failed": Write acknowledged but read-back did not match
 *    - "timeout": Controller did not respond in time
 *    - "unknown": Connection/network error during execution
 */

import net from "net";

// ── Per-controller queue & lock ──────────────────────────────────────────────

const _locks = new Map<string, Promise<void>>();
const COMMAND_COOLDOWN_MS = 100;

async function withLock<T>(controllerId: string, fn: () => Promise<T>): Promise<T> {
  const prev = _locks.get(controllerId) ?? Promise.resolve();
  let resolve!: () => void;
  const next = new Promise<void>((r) => (resolve = r));
  _locks.set(controllerId, next);
  await prev;
  try {
    return await fn();
  } finally {
    // Keep the controller locked during cooldown, including after failed commands.
    // Return the result immediately; only the next command has to wait.
    setTimeout(() => {
      resolve();
      if (_locks.get(controllerId) === next) _locks.delete(controllerId);
    }, COMMAND_COOLDOWN_MS);
  }
}

// ── Modbus TCP protocol frame builders ───────────────────────────────────────

const TIMEOUT_MS = 3_000;

/**
 * FC 05: Write Single Coil
 */
function buildFC05(unitId: number, coilAddr: number, on: boolean, txId = 1): Buffer {
  const buf = Buffer.alloc(12);
  buf.writeUInt16BE(txId, 0); // Transaction ID
  buf.writeUInt16BE(0, 2); // Protocol ID (0 = Modbus TCP)
  buf.writeUInt16BE(6, 4); // Length (6 bytes to follow)
  buf.writeUInt8(unitId, 6); // Unit ID
  buf.writeUInt8(0x05, 7); // FC 05: Write Single Coil
  buf.writeUInt16BE(coilAddr, 8); // Coil Address
  buf.writeUInt16BE(on ? 0xff00 : 0x0000, 10); // 0xFF00 = ON, 0x0000 = OFF
  return buf;
}

/**
 * FC 01: Read Coils
 */
function buildFC01(unitId: number, coilAddr: number, count = 1, txId = 2): Buffer {
  const buf = Buffer.alloc(12);
  buf.writeUInt16BE(txId, 0); // Transaction ID
  buf.writeUInt16BE(0, 2); // Protocol ID (0 = Modbus TCP)
  buf.writeUInt16BE(6, 4); // Length (6 bytes to follow)
  buf.writeUInt8(unitId, 6); // Unit ID
  buf.writeUInt8(0x01, 7); // FC 01: Read Coils
  buf.writeUInt16BE(coilAddr, 8); // Starting Address
  buf.writeUInt16BE(count, 10); // Quantity of coils
  return buf;
}

// ── Modbus TCP transaction execution ─────────────────────────────────────────

function sendModbusFrame(
  socket: net.Socket,
  frame: Buffer
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const onData = (data: Buffer) => {
      cleanup();
      // Minimum Modbus TCP response is 8 bytes
      if (data.length < 8) {
        return reject(new Error("Invalid Modbus response length"));
      }
      const fc = data[7];
      if (fc & 0x80) {
        const errCode = data.length > 8 ? data[8] : 0;
        return reject(new Error(`Modbus Exception Response FC=0x${fc.toString(16)} code=${errCode}`));
      }
      resolve(data);
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      socket.removeListener("data", onData);
      socket.removeListener("error", onError);
    };

    socket.on("data", onData);
    socket.on("error", onError);
    socket.write(frame);
  });
}

/**
 * Execute Write Coil (FC05) followed immediately by Read Back Coil (FC01)
 * over a single TCP connection.
 */
function executeWriteAndVerify(
  ip: string,
  port: number,
  unitId: number,
  coilAddr: number,
  desiredState: boolean
): Promise<{ status: "succeeded" | "verification_failed"; actualState: boolean }> {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let settled = false;

    const done = (err?: Error, result?: { status: "succeeded" | "verification_failed"; actualState: boolean }) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else if (result) resolve(result);
      else reject(new Error("Unknown execution termination"));
    };

    const timer = setTimeout(() => done(new Error("Modbus TCP timeout")), TIMEOUT_MS);

    socket.connect(port, ip, async () => {
      try {
        // Step 1: Write Single Coil (FC 05)
        await sendModbusFrame(socket, buildFC05(unitId, coilAddr, desiredState, 1));

        // Step 2: Read Back Coil (FC 01)
        const readResp = await sendModbusFrame(socket, buildFC01(unitId, coilAddr, 1, 2));

        clearTimeout(timer);

        // Read Coils Response format:
        // [0..5 MBAP header][6 UnitID][7 FC 01][8 Byte count][9 Coil Status Byte]...
        if (readResp.length < 10) {
          throw new Error("Invalid FC 01 response length");
        }
        const coilByte = readResp[9];
        const actualState = (coilByte & 0x01) === 0x01;

        if (actualState === desiredState) {
          done(undefined, { status: "succeeded", actualState });
        } else {
          done(undefined, { status: "verification_failed", actualState });
        }
      } catch (e: any) {
        clearTimeout(timer);
        done(e);
      }
    });

    socket.on("error", (err: Error) => {
      clearTimeout(timer);
      done(err);
    });

    socket.on("close", () => {
      clearTimeout(timer);
      if (!settled) done(new Error("Connection closed unexpectedly"));
    });
  });
}

// ── Public Service Interface ─────────────────────────────────────────────────

export interface ControllerConfig {
  id: string;
  ip: string;
  port: number;
  unitId: number;
}

export interface DeviceConfig {
  id: string;
  coilAddress: number;
}

export type ExecutionStatus = "succeeded" | "verification_failed" | "timeout" | "unknown";

export interface SetCoilResult {
  status: ExecutionStatus;
  requestedState: boolean;
  actualState?: boolean;
  error?: string;
}

/**
 * Executes safe command with per-controller lock, FC05 write, FC01 read-back verification.
 * Never throws — always returns an ExecutionStatus object for logging and API response.
 */
export async function setCoilAndVerify(
  controller: ControllerConfig,
  device: DeviceConfig,
  state: boolean
): Promise<SetCoilResult> {
  return withLock(controller.id, async () => {
    try {
      const res = await executeWriteAndVerify(
        controller.ip,
        controller.port,
        controller.unitId,
        device.coilAddress,
        state
      );

      return {
        status: res.status,
        requestedState: state,
        actualState: res.actualState,
      };
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = msg.toLowerCase().includes("timeout");
      return {
        status: isTimeout ? "timeout" : "unknown",
        requestedState: state,
        error: msg,
      };
    }
  });
}
