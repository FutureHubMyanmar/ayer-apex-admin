export function isEvCharging(description: string) {
  const label = description.trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  return /^(?:ev|electric vehicle)$/i.test(label) ||
    /\b(?:ev|electric vehicle) *(?:charg(?:e|ing|er)|fee|bill)s?\b|\b(?:ev|electric vehicle) *အားသွင်း/i.test(label);
}

// Manual choices have no bill ID. Match their name within one unit and issue month.
export function chargeName(description: string) {
  const label = description.split(" · ")[0].trim().replace(/\s+/g, " ").toLowerCase();
  if (/^monthly maintenance fee - /.test(label) || /^maintenance fee - \d{4}-\d{1,2}/.test(label)) return "maintenance fee";
  if (label.startsWith("parking fee ")) return "parking fee";
  return label;
}

export function billingCategory(description: string, types: Map<string, string>) {
  const label = chargeName(description);
  if (label === "maintenance fee" || label === "monthly maintenance fee") return "Maintenance";
  if (label === "late fee") return "Late fees";
  if (label === "parking fee") return "Parking";
  if (label.startsWith("booking fee - ")) return "Bookings";
  if (isEvCharging(description)) return "EV charging";
  const utility = types.get(label);
  if (utility && /internet|iptv|entertainment/i.test(utility)) return "Internet & IPTV";
  return utility || "Other charges";
}

export function duplicateCharge(items: { description: string; sourceKey?: string | null }[], blocked?: Iterable<string>) {
  const taken = new Set(blocked);
  for (const item of items) if (item.sourceKey) taken.add(chargeName(item.description));
  for (const item of items) {
    if (item.sourceKey || !item.description) continue;
    const name = chargeName(item.description);
    // A copied bill label must not bypass source validation as a manual line.
    if (taken.has(name) || / · [A-Za-z]{3} \d{4} · .+$/.test(item.description)) return true;
    taken.add(name);
  }
  return false;
}
