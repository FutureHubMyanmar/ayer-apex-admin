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
  mobileRoom: string | null;
  showOnMobile: boolean;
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

type MobilePlacement = { mobileRoom?: string | null; mobileGroup: string | null };

export function groupByMobileRoom<T extends MobilePlacement>(devices: readonly T[]) {
  const rooms = new Map<string | null, { direct: T[]; groups: Map<string, T[]> }>();
  for (const device of devices) {
    const room = device.mobileRoom ?? null;
    if (!room && !device.mobileGroup) continue;
    if (!rooms.has(room)) rooms.set(room, { direct: [], groups: new Map() });
    const { direct, groups } = rooms.get(room)!;
    if (!device.mobileGroup) {
      direct.push(device);
    } else {
      const members = groups.get(device.mobileGroup) ?? [];
      members.push(device);
      groups.set(device.mobileGroup, members);
    }
  }
  return Array.from(rooms, ([name, { direct, groups }]) => ({
    name, direct, groups: Array.from(groups, ([name, members]) => ({ name, members })),
  }));
}

// Call after resident, hub and control eligibility filtering.
export function mobileControlLayout(devices: readonly (MobilePlacement & {
  id: string; name: string; controlType: string;
})[]) {
  const button = ({ id, name, controlType }: (typeof devices)[number]) => ({ deviceId: id, name, controlType });
  const rooms = groupByMobileRoom(devices).map(room => ({
    name: room.name,
    buttons: room.direct.map(button),
    groups: room.groups.map(group => ({
      name: group.name,
      buttons: group.members.map(button),
    })),
  }));
  // Flat clients need distinct headings for identically named groups in different rooms.
  const groups = rooms.flatMap(room => room.groups.map(group => ({
    ...group, name: room.name ? `${room.name} / ${group.name}` : group.name,
  })));
  return { rooms, groups };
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
