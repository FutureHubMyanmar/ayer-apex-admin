import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import type { ClientNode } from "@matter/main";
import type { MatterCoolingCommand, MatterCoolingView, MatterPairPhase } from "@/lib/aquara-contracts";
import { HttpError } from "@/lib/server/session";
import { parseMatterSetupCode } from "./matter-setup-code";
import { confirmSwitchState, matterCoolingRequest, matterOnOffRequest } from "./matter-command";
import { matterCoolingView, matterEndpoints, matterInventoryClusters, matterUniqueId, switchStates, type SwitchChannel, type MatterEndpoint } from "./matter-inventory";

export type { MatterEndpoint } from "./matter-inventory";

export interface MatterAdapter {
  paired(nodeId: string): Promise<boolean>;
  pair(nodeId: string, setupCode: string, onPhase?: (phase: MatterPairPhase) => void): Promise<void>;
  endpoints(nodeId: string): Promise<MatterEndpoint[]>;
  setOnOff(nodeId: string, endpointId: number, on: boolean, uniqueId?: string | null, retryRead?: boolean): Promise<{ reportedState: boolean | null }>;
  setCooling?(nodeId: string, endpointId: number, uniqueId: string | null, command: MatterCoolingCommand): Promise<MatterCoolingView | null>;
  unpair(nodeId: string): Promise<void>;
  forget(nodeId: string): Promise<void>;
}

async function createRuntime() {
  const [sdk, protocol, thermostat] = await Promise.all([
    import("@matter/main"), import("@matter/protocol"),
    import("@matter/types/clusters/thermostat"),
  ]);
  sdk.Logger.level = "error";
  const storage = resolve(process.env.MATTER_STORAGE_PATH ?? ".local/matter");
  await mkdir(storage, { recursive: true, mode: 0o700 });
  const environment = sdk.Environment.default;
  environment.vars.set("storage.path", storage);
  if (process.env.MATTER_INTERFACE) environment.vars.set("mdns.networkInterface", process.env.MATTER_INTERFACE);
  const node = await sdk.ServerNode.create(sdk.ServerNode.RootEndpointWithoutGroupcast.with(sdk.ControllerBehavior), {
    id: "sky-haven-control", environment,
    commissioning: { enabled: false }, controller: { adminFabricLabel: "Sky Haven" },
    network: { autoStartCommissionedPeers: false }, subscriptions: { persistenceEnabled: false },
  });
  try {
    const authority = await node.env.load(protocol.FabricAuthority);
    const restoredFabric = authority.fabrics.length > 0;
    const fabric = await authority.defaultFabric({ adminFabricLabel: "Sky Haven" });
    await node.start();
    return { sdk, protocol, node, fabric, restoredFabric, ...thermostat };
  } catch (error) { await node.close(); throw error; }
}

// Next can load the billing and device routes in separate module instances.
// Both must use the same controller and persistent fabric in this process.
const controller = globalThis as typeof globalThis & { skyMatterRuntime?: ReturnType<typeof createRuntime> };
async function getRuntime() {
  if (!controller.skyMatterRuntime) controller.skyMatterRuntime = createRuntime().catch(error => {
    controller.skyMatterRuntime = undefined;
    console.error({ event: "matter_start_failed", error: error instanceof Error ? error.message : "Unknown startup error" });
    throw new HttpError(503, "Matter could not start. Check the persistent storage directory and local IPv6 network.");
  });
  return controller.skyMatterRuntime;
}

async function commissionedPeer(nodeId: string) {
  const current = await getRuntime();
  const peer = current.node.peers.get(current.fabric.addressOf(current.sdk.NodeId(BigInt(nodeId))));
  if (!peer?.lifecycle.isCommissioned) throw new HttpError(409, "Hub pairing was not found in Matter storage. Restore the fabric backup or pair the hub again.");
  return { ...current, peer };
}

async function readyPeer(nodeId: string) {
  const current = await commissionedPeer(nodeId);
  const { peer } = current;
  // A restored peer may have no active subscription. Read its structure directly
  // instead of waiting for a seeded event that may never be emitted.
  if (!peer.lifecycle.isSeeded) {
    const request = {
      ...current.protocol.Read({ attributes: [{}] }), includeKnownVersions: true,
      connectionTimeout: current.sdk.Seconds(20), abort: AbortSignal.timeout(30000),
    };
    for await (const chunk of peer.interaction.read(request)) { for await (const _report of chunk) { /* Reading installs the remote endpoint structure. */ } }
  }
  return current;
}

async function readStates(current: Awaited<ReturnType<typeof commissionedPeer>>, endpointId: number, abort: AbortSignal) {
  const { sdk, protocol, peer } = current;
  const request = {
    ...protocol.Read({ attributes: [{
      endpointId: sdk.EndpointNumber(endpointId),
      clusterId: sdk.ClusterId(6), attributeId: sdk.AttributeId(0),
    }] }), includeKnownVersions: true, connectionTimeout: sdk.Seconds(8), abort,
  };
  const states = new Map<number, boolean>();
  for await (const chunk of peer.interaction.read(request)) {
    for await (const report of chunk) {
      if (report.kind === "attr-value" && typeof report.value === "boolean") states.set(report.path.endpointId, report.value);
    }
  }
  return states;
}

type MatterPeer = Awaited<ReturnType<typeof commissionedPeer>>;

async function readDeviceAttributes(current: MatterPeer, clusters: (number | [number, number])[], endpointId?: number) {
  const { sdk, protocol, peer } = current;
  const request = {
    ...protocol.Read({ attributes: clusters.map(path => ({
      clusterId: sdk.ClusterId(typeof path === "number" ? path : path[0]),
      ...(typeof path === "number" ? {} : { attributeId: sdk.AttributeId(path[1]) }),
      endpointId: endpointId === undefined ? undefined : sdk.EndpointNumber(endpointId),
    })) }),
    includeKnownVersions: true, connectionTimeout: sdk.Seconds(8), abort: AbortSignal.timeout(15000),
  };
  const values = new Map<number, Map<number, Map<number, unknown>>>();
  for await (const chunk of peer.interaction.read(request)) {
    for await (const report of chunk) {
      if (report.kind !== "attr-value") continue;
      const { endpointId: endpoint, clusterId, attributeId } = report.path;
      if (!values.has(endpoint)) values.set(endpoint, new Map());
      const endpointValues = values.get(endpoint)!;
      if (!endpointValues.has(clusterId)) endpointValues.set(clusterId, new Map());
      endpointValues.get(clusterId)!.set(attributeId, report.value);
    }
  }
  return values;
}

export async function readSwitchStates(nodeId: string, channels: SwitchChannel[]) {
  const current = await getRuntime();
  const peer = await current.node.peers.forAddress(current.fabric.addressOf(current.sdk.NodeId(BigInt(nodeId))));
  const values = await readDeviceAttributes({ ...current, peer }, [[6, 0], [0x39, 0x11], [0x39, 0x12]]);
  return switchStates(values, channels);
}

// Matter Electrical Power Measurement reports signed active power in milliwatts.
export async function readActivePower(nodeId: string, channels: {
  endpointId: number; parentEndpointId: number | null; uniqueId: string | null;
}[]) {
  // A restored controller may have the fabric but no in-memory peer. The
  // read still requires an authenticated Matter session with the paired hub.
  const current = await getRuntime();
  const peer = await current.node.peers.forAddress(current.fabric.addressOf(current.sdk.NodeId(BigInt(nodeId))));
  const values = await readDeviceAttributes({ ...current, peer }, [[0x90, 8], [0x1d, 1], [0x39, 0x11], [0x39, 0x12]]);
  const meters = channels.filter(({ endpointId }) => {
    const servers = values.get(endpointId)?.get(0x1d)?.get(1);
    return Array.isArray(servers) && servers.includes(0x90);
  });
  const parents = new Set(meters.map(m => m.endpointId));
  return meters.filter(m => m.parentEndpointId === null || !parents.has(m.parentEndpointId)).map(({ endpointId, parentEndpointId, uniqueId }) => {
    const info = values.get(endpointId)?.get(0x39);
    const parent = parentEndpointId === null ? undefined : values.get(parentEndpointId)?.get(0x39);
    if (info?.get(0x11) === false || parent?.get(0x11) === false || (uniqueId && matterUniqueId(info) !== uniqueId)) return null;
    const mw = values.get(endpointId)?.get(0x90)?.get(8);
    return (typeof mw === "number" || typeof mw === "bigint") && Number.isSafeInteger(Number(mw)) ? Number(mw) : null;
  });
}

export const matterAdapter: MatterAdapter = {
  async paired(nodeId) {
    const { sdk, node, fabric } = await getRuntime();
    return node.peers.get(fabric.addressOf(sdk.NodeId(BigInt(nodeId))))?.lifecycle.isCommissioned === true;
  },
  async pair(nodeId, setupCode, onPhase) {
    // Decode before opening sockets or creating fabric storage. Never log an onboarding payload.
    const decoded = await parseMatterSetupCode(setupCode);
    const { sdk, protocol, node } = await getRuntime();
    const startedAt = Date.now();
    let phase: MatterPairPhase = "discovering";
    class HubDiscovery extends sdk.CommissioningDiscovery {
      protected override onDiscovered(peer: ClientNode) {
        phase = "connecting";
        onPhase?.(phase);
        super.onDiscovered(peer);
      }
    }
    try {
      await new HubDiscovery(node, {
        ...decoded.identifier, passcode: decoded.passcode, nodeId: sdk.NodeId(BigInt(nodeId)),
        discoveryCapabilities: { onIpNetwork: true, ble: false },
        timeout: sdk.Seconds(60), caseConnectionTimeout: sdk.Seconds(35),
        // Device import already does a bounded read after commissioning.
        autoSubscribe: false, autoStateInitialize: false,
        onAttestationFailure: findings => findings.every(finding => finding.level !== "error"),
      });
    } catch (error) {
      const failures = [
        { type: protocol.PasscodeMismatchError, status: 400, message: "The hub rejected the Matter code. Generate a new code in Aqara Home and try again." },
        { type: sdk.DeviceNotDiscoveredError, status: 504, message: "No hub advertising for this setup code was found within 60 seconds. Open Third-Party Matter Ecosystems in Aqara Home and check that the hub and server are on the same local network." },
        { type: sdk.NoDiscoveryTransportError, status: 503, message: "Matter discovery is unavailable on the server. Check the active LAN interface and local IPv6 configuration." },
        { type: protocol.OperativeConnectionFailedError, status: 504, message: "The hub accepted the setup code, but the server could not establish the final Matter connection. Check IPv6 and mDNS on the local network." },
        { type: protocol.DeviceAttestationError, status: 502, message: "The hub was found, but its Matter certificate could not be verified. Check the hub firmware and server time." },
        { type: sdk.DiscoveryIncompleteError, status: 504, message: "The hub was found, but it did not answer the Matter setup connection. Check LAN access and open a new pairing window." },
      ];
      const failure = failures.find(({ type }) => sdk.causedBy(error, type));
      console.warn({ event: "matter_pair_failed", phase, elapsedMs: Date.now() - startedAt, errorType: failure?.type.name ?? (error instanceof Error ? error.constructor.name : "UnknownError") });
      throw new HttpError(failure?.status ?? 502, failure?.message ?? "Matter pairing did not complete. Open a new pairing window in Aqara Home and check the hub's local network connection.");
    }
  },
  async endpoints(nodeId) {
    const current = await getRuntime();
    const address = current.fabric.addressOf(current.sdk.NodeId(BigInt(nodeId)));
    // A stored fabric can authenticate the saved node even after its peer cache is lost.
    const peer = current.node.peers.get(address)
      ?? (current.restoredFabric ? await current.node.peers.forAddress(address) : undefined);
    if (!peer?.lifecycle.isCommissioned) throw new HttpError(409, "Matter pairing is unavailable. Check the controller's persistent storage.");
    const ready = await readyPeer(nodeId);
    return matterEndpoints(await readDeviceAttributes(ready, matterInventoryClusters));
  },
  async setCooling(nodeId, endpointId, uniqueId, command) {
    const current = await readyPeer(nodeId);
    const values = await readDeviceAttributes(current, [current.Thermostat.id, 0x0039], endpointId);
    const basic = values.get(endpointId)?.get(0x0039);
    if (uniqueId && matterUniqueId(basic) !== uniqueId) throw new HttpError(409, "This Matter endpoint changed. Refresh Devices and check its room assignment.");
    if (basic?.get(0x11) === false) throw new HttpError(409, "This accessory is unreachable through the hub.");
    const state = matterCoolingView(values.get(endpointId)?.get(current.Thermostat.id));
    if (!state || ("mode" in command && !state.canSetMode)) throw new HttpError(422, "This Matter endpoint does not expose cooling mode control.");
    if ("setpointCelsius" in command) {
      if (!state.setpoint) throw new HttpError(422, "This Matter endpoint does not expose a cooling setpoint.");
      if ((state.setpoint.minimum !== null && command.setpointCelsius < state.setpoint.minimum)
        || (state.setpoint.maximum !== null && command.setpointCelsius > state.setpoint.maximum)) {
        throw new HttpError(422, "Cooling setpoint is outside the range reported by the hub.");
      }
    }
    const request = {
      ...await matterCoolingRequest(endpointId, command),
      abort: AbortSignal.timeout(10000), connectionTimeout: current.sdk.Seconds(8),
    };
    const statuses = await current.peer.interaction.write(request);
    if (statuses.some(report => report.status !== 0)) throw new HttpError(422, "The hub rejected the requested cooling setting.");
    if (!statuses.length) throw new HttpError(502, "The hub did not acknowledge the cooling command.");
    try {
      const report = await readDeviceAttributes(current, [current.Thermostat.id], endpointId);
      return matterCoolingView(report.get(endpointId)?.get(current.Thermostat.id));
    } catch { return null; }
  },
  async setOnOff(nodeId, endpointId, on, uniqueId, retryRead = false) {
    const current = await commissionedPeer(nodeId);
    if (uniqueId) {
      const values = await readDeviceAttributes(current, [0x0039], endpointId);
      const basic = values.get(endpointId)?.get(0x0039);
      if (matterUniqueId(basic) !== uniqueId) throw new HttpError(409, "This Matter endpoint changed. Refresh Devices and check its room assignment.");
      if (basic?.get(0x11) === false) throw new HttpError(409, "This accessory is unreachable through the hub.");
    }
    const request = {
      ...await matterOnOffRequest(endpointId, on),
      abort: AbortSignal.timeout(10000), connectionTimeout: current.sdk.Seconds(8), batchDuration: false as const,
    };
    let acknowledged = false;
    for await (const chunk of current.peer.interaction.invoke(request)) {
      for (const report of chunk) {
        if (report.kind === "cmd-status" && report.status !== 0) throw current.protocol.ResultStatus.errorOf(report);
        if (report.kind === "cmd-status" && report.status === 0) acknowledged = true;
      }
    }
    if (!acknowledged) throw new HttpError(502, "The hub did not acknowledge the device command.");
    // IR bridge endpoints may reset immediately or omit state reports. An acknowledged
    // command is distinct from a verified appliance state; never replay it automatically.
    const reportedState = await confirmSwitchState(on, async signal =>
      (await readStates(current, endpointId, signal)).get(endpointId) ?? null, retryRead);
    return { reportedState };
  },
  async unpair(nodeId) {
    // Decommission reads the root fabric index itself. Waiting for every bridged
    // endpoint to finish subscription first can block unpairing indefinitely.
    const { peer } = await commissionedPeer(nodeId);
    await peer.decommission();
  },
  async forget(nodeId) {
    const { sdk, node, fabric } = await getRuntime();
    const peer = node.peers.get(fabric.addressOf(sdk.NodeId(BigInt(nodeId))));
    // A reset peer cannot confirm decommissioning. Missing local state is already clean.
    await peer?.delete();
  },
};

export async function closeMatter() {
  const current = controller.skyMatterRuntime;
  controller.skyMatterRuntime = undefined;
  if (current) await (await current).node.close();
}
