import { timingSafeEqual } from "node:crypto";

export const DASHBOARD_NETWORK_HEADER = "x-sky-haven-network-access";

export function trustedDashboardAccount(header: string | string[] | null | undefined) {
  const account = process.env.DASHBOARD_QUICK_LOGIN_EMAIL?.trim().toLowerCase();
  const proxyKey = process.env.DASHBOARD_QUICK_LOGIN_PROXY_KEY;
  const validKey = /^[a-f0-9]{64}$/;
  if (!account || !proxyKey || !validKey.test(proxyKey) || typeof header !== "string" || !validKey.test(header)) {
    return null;
  }

  return timingSafeEqual(Buffer.from(header, "hex"), Buffer.from(proxyKey, "hex")) ? account : null;
}
