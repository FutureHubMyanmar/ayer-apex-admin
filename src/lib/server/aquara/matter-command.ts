import type { MatterCoolingCommand } from "@/lib/aquara-contracts";
import { setTimeout as delay } from "node:timers/promises";

// A bridged switch can still report its old value just after acknowledgement.
// Poll only the attribute, sharing the original read timeout across attempts.
export async function confirmSwitchState(
  desired: boolean,
  read: (signal: AbortSignal) => Promise<boolean | null>,
  retry: boolean,
) {
  const signal = AbortSignal.timeout(10000);
  let last: boolean | null = null;
  for (const wait of retry ? [0, 250, 500, 1000] : [0]) {
    if (signal.aborted) break;
    try {
      if (wait) await delay(wait, undefined, { signal });
      last = (await read(signal)) ?? last;
      if (last === desired) break;
    } catch {
      // A read failure does not invalidate an acknowledged command.
    }
  }
  return last;
}

// Matter On/Off commands have a void payload. Passing {} fails SDK validation
// before any network request is sent.
export async function matterOnOffRequest(endpointId: number, on: boolean) {
  const [{ Invoke }, { EndpointNumber }, { OnOffClient }] = await Promise.all([
    import("@matter/protocol"), import("@matter/main"), import("@matter/main/behaviors/on-off"),
  ]);
  return Invoke({ commands: [{ endpoint: EndpointNumber(endpointId), cluster: OnOffClient.cluster, command: on ? "on" : "off" }] });
}
export async function matterCoolingRequest(endpointId: number, command: MatterCoolingCommand) {
  const [{ Write }, { EndpointNumber }, { ThermostatClient }, { Thermostat }] = await Promise.all([
    import("@matter/protocol"), import("@matter/main"), import("@matter/main/behaviors/thermostat"),
    import("@matter/types/clusters/thermostat"),
  ]);
  const attribute = "mode" in command ? "systemMode" : "occupiedCoolingSetpoint";
  const value = "mode" in command
    ? command.mode === "cool" ? Thermostat.SystemMode.Cool : Thermostat.SystemMode.Off
    : Math.round(command.setpointCelsius * 100);
  return Write(Write.Attribute({ endpoint: EndpointNumber(endpointId), cluster: ThermostatClient.cluster, attributes: attribute, value }));
}
