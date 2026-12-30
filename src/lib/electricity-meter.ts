import { customFieldLabels } from "./custom-field-labels";
import { z } from "zod";

export function measuredPower(milliwatts: (number | null)[]) {
  const total = milliwatts.length;
  const watts = total && milliwatts.every(n => n !== null && Number.isSafeInteger(n))
    ? milliwatts.reduce<number>((sum, n) => sum + (n ?? 0), 0) / 1000 : null;
  return { total, watts };
}

const perWatt = z.object({
  customFields: customFieldLabels.optional(),
  wattsPerSwitch: z.number().min(0.01).max(100000),
  pricePerWatt: z.number().min(0).max(1000000),
}).strict();
// Preserve the displayed amount for existing installations on first load.
const legacy = perWatt.omit({ pricePerWatt: true }).extend({
  pricePerKwh: z.number().min(0).max(1000000),
}).transform(({ pricePerKwh, ...settings }) => ({ ...settings, pricePerWatt: pricePerKwh / 1000 }));
export const meterSettings = perWatt.or(legacy);
export const defaultMeterSettings = { wattsPerSwitch: 20, pricePerWatt: 0.25 };

// Use the hub's original model name, never the mobile label or visibility toggle.
export function meterChannels<T extends {
  endpointId: number; parentEndpointId: number | null; sourceName: string | null;
  supportsOnOff: boolean; status: string;
}>(devices: T[]) {
  const switches = new Set(devices
    .filter(device => /\bZ1[\s_-]*Pro\b/i.test(device.sourceName ?? ""))
    .map(device => device.endpointId));
  const parents = new Set(devices.map(device => device.parentEndpointId));
  return devices.filter(device =>
    device.status === "Active" && device.supportsOnOff && !parents.has(device.endpointId) &&
    (switches.has(device.endpointId) ||
      (device.parentEndpointId !== null && switches.has(device.parentEndpointId)))
  );
}

export function meterReading(states: (boolean | null)[], settings: z.infer<typeof meterSettings>) {
  const total = states.length;
  const active = states.filter(state => state === true).length;
  const watts = total && !states.includes(null) ? active * settings.wattsPerSwitch : null;
  return {
    ...settings, total, active, watts,
    amountKyat: watts === null ? null : watts * settings.pricePerWatt,
  };
}
