export type AquaraDeviceView = {
  id: string;
  hubId: string;
  condoUnitId: string | null;
  condoUnit?: { id: string; unitNumber: string } | null;
  endpointId: number;
  sourceName?: string | null;
  parentEndpointId?: number | null;
  name: string;
  mobileGroup: string | null;
  icon: string;
  supportsOnOff: boolean;
  cooling?: MatterCoolingView | null;
  cooling16SceneId?: string | null;
  available: boolean;
  desiredState: boolean | null;
  reportedState: boolean | null;
  status: string;
};

export type MatterHubView = {
  id: string;
  code: string;
  name: string;
  model: string;
  condoUnitId: string | null;
  status: string;
  commissionedAt: string | null;
  hasPairing?: boolean;
  lastSeenAt: string | null;
  devices: AquaraDeviceView[];
  busy?: boolean;
  pairingJob?: MatterPairJobView | null;
};

export type MatterPairPhase = "discovering" | "connecting" | "importing";

export type MatterCoolingView = {
  mode: "off" | "cool" | "other" | null;
  canSetMode: boolean;
  setpoint: { celsius: number; minimum: number | null; maximum: number | null } | null;
  roomCelsius: number | null;
};

export type MatterCoolingCommand = { mode: "off" | "cool" } | { setpointCelsius: number };

export function mobileDeviceName(name: string, sourceName?: string | null) {
  return name.trim() || sourceName || name;
}

// Group only the controls already filtered for one resident and one hub.
export function mobileControlGroups(devices: readonly {
  id: string; name: string; mobileGroup: string | null; controlType: string;
}[]) {
  type Button = { deviceId: string; name: string; controlType: string };
  const groups = new Map<string, Button[]>();
  for (const { id, name, mobileGroup, controlType } of devices) {
    if (!mobileGroup) continue;
    const buttons = groups.get(mobileGroup) ?? [];
    buttons.push({ deviceId: id, name, controlType });
    groups.set(mobileGroup, buttons);
  }
  return Array.from(groups, ([name, buttons]) => ({ name, buttons }));
}

export function mobileControlType(device: {
  available: boolean;
  supportsOnOff: boolean;
  icon: string;
  cooling: unknown;
}) {
  if (!device.available) return null;
  if (device.icon === "scene") return device.supportsOnOff ? "scene" : null;
  const cooling = device.cooling as MatterCoolingView | null;
  if (cooling?.canSetMode || cooling?.setpoint) return "cooling";
  return device.supportsOnOff ? "on-off" : null;
}

export function hasDirectCooling16(cooling: MatterCoolingView | null | undefined) {
  const setpoint = cooling?.setpoint;
  return !!setpoint && setpoint.minimum !== null && setpoint.minimum <= 16 && (setpoint.maximum === null || setpoint.maximum >= 16);
}

export type MatterPairJobView = {
  id: string;
  hubId: string;
  state: "running" | "done" | "failed";
  phase: MatterPairPhase;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
  warning?: string;
};

export type MatterCommandView = {
  id: string;
  deviceId: string | null;
  deviceName?: string | null;
  command: boolean | null;
  coolingCommand?: MatterCoolingCommand | null;
  result: string;
  reportedState: boolean | null;
  errorMessage: string | null;
  executedAt: string;
  device?: { name: string } | null;
};
