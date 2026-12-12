import type { MatterCoolingCommand } from "@/lib/aquara-contracts";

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
