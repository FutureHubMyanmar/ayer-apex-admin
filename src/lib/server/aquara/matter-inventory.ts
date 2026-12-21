import type { MatterCoolingView } from "@/lib/aquara-contracts";
import { HttpError } from "@/lib/server/session";

export type MatterAttributes = ReadonlyMap<number, unknown>;
export type MatterInventory = ReadonlyMap<number, ReadonlyMap<number, MatterAttributes>>;
export type MatterEndpoint = {
  endpointId: number;
  uniqueId?: string | null;
  name: string;
  parentEndpointId?: number;
  supportsOnOff: boolean;
  available: boolean;
  reportedState: boolean | null;
  cooling?: MatterCoolingView | null;
};

export const matterInventoryClusters = [0x001d, 0x0039, 0x0040, 0x0041, 0x0006, 0x0201];
const numberAt = (attributes: MatterAttributes | undefined, id: number) => {
  const value = attributes?.get(id);
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};
const stringAt = (attributes: MatterAttributes | undefined, id: number) => {
  const value = attributes?.get(id);
  return typeof value === "string" ? value.trim() || null : null;
};
const identifiers = (value: unknown): number[] | null =>
  Array.isArray(value) && value.every(id => Number.isInteger(id) && id >= 0) ? value : null;

export function matterCoolingView(attributes?: MatterAttributes): MatterCoolingView | null {
  const room = numberAt(attributes, 0x00);
  const target = numberAt(attributes, 0x11);
  const minimum = numberAt(attributes, 0x17) ?? numberAt(attributes, 0x05);
  const maximum = numberAt(attributes, 0x18) ?? numberAt(attributes, 0x06);
  const sequence = numberAt(attributes, 0x1b);
  const mode = numberAt(attributes, 0x1c);
  const coolingMode = sequence !== null && [0, 1, 4, 5].includes(sequence);
  if (sequence === 2 || sequence === 3 || (target === null && !coolingMode && mode !== 3)) return null;
  return {
    mode: mode === 0 ? "off" : mode === 3 ? "cool" : mode === null ? null : "other",
    canSetMode: mode !== null,
    setpoint: target !== null && (minimum === null || target >= minimum) && (maximum === null || target <= maximum)
      ? { celsius: target / 100, minimum: minimum === null ? null : minimum / 100, maximum: maximum === null ? null : maximum / 100 }
      : null,
    roomCelsius: room === null ? null : room / 100,
  };
}

export const matterUniqueId = (attributes?: MatterAttributes) => stringAt(attributes, 0x12);

export type SwitchChannel = { endpointId: number; parentEndpointId: number | null; uniqueId: string | null };

export function switchStates(values: MatterInventory, channels: SwitchChannel[]) {
  // Count individual rockers, not a combined master endpoint as another load.
  const parents = new Set(channels.map(channel => channel.parentEndpointId));
  return channels.filter(channel => !parents.has(channel.endpointId)).map(({ endpointId, parentEndpointId, uniqueId }) => {
    const info = values.get(endpointId)?.get(0x39);
    const parent = parentEndpointId === null ? undefined : values.get(parentEndpointId)?.get(0x39);
    if (info?.get(0x11) === false || parent?.get(0x11) === false || (uniqueId && matterUniqueId(info) !== uniqueId)) return null;
    const state = values.get(endpointId)?.get(6)?.get(0);
    return typeof state === "boolean" ? state : null;
  });
}

export function matterEndpoints(values: MatterInventory): MatterEndpoint[] {
  const descriptor = (id: number) => values.get(id)?.get(0x001d);
  const basic = (id: number) => values.get(id)?.get(0x0039);
  const rootParts = identifiers(descriptor(0)?.get(3));
  const readError = () => new HttpError(502, "The hub did not report a complete Matter device list. Try Refresh Devices again.");
  if (!rootParts) throw readError();
  const advertised = new Map<number, { servers: number[]; children: number[]; aggregator: boolean }>();
  const pending = [...rootParts];
  while (pending.length) {
    const id = pending.pop()!;
    if (id === 0 || advertised.has(id)) continue;
    const attributes = descriptor(id);
    const types = attributes?.get(0);
    const servers = identifiers(attributes?.get(1));
    const children = identifiers(attributes?.get(3));
    if (!servers || !children || !Array.isArray(types)) throw readError();
    const aggregator = types.some(type => type?.deviceType === 0x000e);
    advertised.set(id, { servers, children, aggregator });
    pending.push(...children);
  }
  const parents = new Map<number, number>();
  // The root and aggregators enumerate devices for the bridge. Other parts
  // lists describe actual composed accessories, e.g. a three rocker switch.
  for (const [parent, part] of [...advertised].sort((a, b) => b[1].children.length - a[1].children.length)) {
    if (!part.aggregator) for (const child of part.children) if (child !== parent) parents.set(child, parent);
  }
  const result: MatterEndpoint[] = [];
  for (const [id, part] of advertised) {
    if (part.aggregator) continue;
    const clusters = values.get(id);
    const onOff = clusters?.get(0x0006);
    const commands = identifiers(onOff?.get(0xfff9));
    const supportsOnOff = part.servers.includes(0x0006) && (!commands || commands.includes(1));
    const info = basic(id);
    const cooling = matterCoolingView(clusters?.get(0x0201));
    if (!supportsOnOff && !part.servers.includes(0x0039) && !part.servers.includes(0x0090) && !cooling) continue;
    const parent = parents.get(id);
    const parentInfo = parent === undefined ? undefined : basic(parent);
    const parentName = stringAt(parentInfo, 0x05) ?? stringAt(parentInfo, 0x03);
    const labels = [clusters?.get(0x0041)?.get(0), clusters?.get(0x0040)?.get(0)].flatMap(value => Array.isArray(value) ? value : []);
    const label = labels.find(entry => typeof entry?.label === "string" && /^(name|label|channel|gang)$/i.test(entry.label)
      && typeof entry.value === "string" && entry.value.trim())?.value.trim();
    const channel = parent === undefined || !supportsOnOff ? 0 : (advertised.get(parent)?.children ?? [])
      .filter(child => parents.get(child) === parent && advertised.get(child)?.servers.includes(0x0006)).indexOf(id) + 1;
    const name = stringAt(info, 0x05)
      ?? (parentName && channel ? `${parentName} · ${label || `Channel ${channel}`}` : label)
      ?? stringAt(info, 0x03)
      ?? `Matter endpoint ${id}`;
    const reportedState = onOff?.get(0);
    result.push({
      endpointId: id, uniqueId: matterUniqueId(info), name: name.slice(0, 120),
      parentEndpointId: parent, supportsOnOff, cooling,
      available: (info?.get(0x11) ?? parentInfo?.get(0x11)) !== false,
      reportedState: typeof reportedState === "boolean" ? reportedState : null,
    });
  }
  return result.sort((a, b) => a.endpointId - b.endpointId);
}
