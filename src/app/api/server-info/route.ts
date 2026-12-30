import os from "node:os";
import { NextResponse } from "next/server";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Adapters phones can't reach: VPNs, virtual switches, container/VM networks */
const VIRTUAL = /vEthernet|virtual|vmware|vbox|hyper-?v|wsl|docker|loopback|tap|tun|outline|tailscale|zerotier|hamachi|bluetooth/i;

/** Rank: home/office Wi-Fi & LAN ranges first; carrier-grade NAT (100.64/10, used by VPNs) and link-local never. */
function lanRank(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  if (a === 192 && b === 168) return 0;
  if (a === 10) return 1;
  if (a === 172 && b >= 16 && b <= 31) return 2;
  if ((a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)) return -1;
  return 3;
}

/**
 * Addresses residents type into the mobile app's "Server address": this computer's
 * Wi-Fi / LAN IPs with the port the admin is being served on.
 */
export const GET = handle(async (req: Request) => {
  await requireModuleSession("settings");
  const host = req.headers.get("host") ?? "";
  const port = host.includes(":") ? host.split(":").pop() : process.env.PORT || "80";
  const wifi = (name: string) => (/wi-?fi|wlan|wireless/i.test(name) ? 0 : 1);
  const addresses = Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => (list ?? []).map((i) => ({ name, ...i })))
    .filter((i) => i.family === "IPv4" && !i.internal && !VIRTUAL.test(i.name) && lanRank(i.address) >= 0)
    .sort((x, y) => lanRank(x.address) - lanRank(y.address) || wifi(x.name) - wifi(y.name))
    .map((i) => ({ name: i.name, url: `http://${i.address}${port === "80" ? "" : `:${port}`}` }));
  return NextResponse.json({ port, addresses });
});
