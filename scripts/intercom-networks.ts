import { BlockList, isIPv4 } from "node:net";

export function pilotNetworks(extra = "") {
  const list = new BlockList();
  list.addSubnet("192.168.16.0", 24);
  for (const entry of extra.split(",").map(value => value.trim()).filter(Boolean)) {
    const [address, bits = "32", ...rest] = entry.split("/");
    const prefix = Number(bits);
    const [a, b] = address.split(".").map(Number);
    const minimum = a === 10 ? 8 : a === 172 && b >= 16 && b <= 31 ? 12 : a === 192 && b === 168 ? 16 : 33;
    if (!isIPv4(address) || rest.length || !/^\d{1,2}$/.test(bits) || prefix < minimum || prefix > 32) {
      throw new Error("INTERCOM_EXTRA_CLIENTS requires private IPv4 addresses or private CIDRs");
    }
    list.addSubnet(address, prefix);
  }
  return (address: string) => isIPv4(address) && list.check(address);
}
