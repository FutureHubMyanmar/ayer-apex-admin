import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { HttpError } from "@/lib/server/session";

// This pilot has a single receiver. Never infer its owner from a request parameter.
function config() {
  const unit = process.env.INTERCOM_PILOT_UNIT_ID?.trim();
  const resident = process.env.INTERCOM_PILOT_RESIDENT_ID?.trim();
  const password = process.env.INTERCOM_MOBILE_PASSWORD ?? "";
  const origin = process.env.NEXTAUTH_URL ?? "";
  const key = process.env.NEXTAUTH_SECRET;
  if (!unit || !resident || !key || !/^[a-zA-Z0-9]{32,64}$/.test(password)) return;
  let url: URL;
  try { url = new URL(origin); } catch { return; }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return;
  return { unit, resident, password, url, key };
}

type Config = NonNullable<ReturnType<typeof config>>;

export function mobileIntercomEnabled(resident: string, unit: string) {
  const c = config();
  return c?.resident === resident && c.unit === unit;
}

function sign(c: Config, body: string) {
  // Separate this capability from the resident bearer token and invalidate on reallocation.
  return createHmac("sha256", c.key)
    .update(JSON.stringify(["intercom-ws-v1", c.url.origin, c.unit, c.resident, c.password, body]))
    .digest("base64url");
}

export function provisionIntercom(resident: string, unit: string, now = Date.now()) {
  const c = config();
  if (!c) throw new HttpError(503, "Gate intercom is not configured");
  if (resident !== c.resident || unit !== c.unit) throw new HttpError(403, "Intercom is not enabled for this account");
  const expires = Math.floor(now / 1000) + 60;
  const body = `${expires}.${randomBytes(16).toString("base64url")}`;
  return {
    mode: "foreground", gateNumber: "6100", ringSeconds: 30,
    sip: {
      uri: `sip:6400@${c.url.hostname}`, authorizationUser: "6400", password: c.password,
      webSocketUrl: `wss://${c.url.host}/intercom/ws`,
      ticket: `${body}.${sign(c, body)}`, ticketExpiresAt: new Date(expires * 1000).toISOString(),
    },
    media: { audio: "sendrecv", video: "recvonly", videoCodec: "H264", iceServers: [] },
  };
}

export function validIntercomTicket(header: string | null, now = Date.now()) {
  const c = config();
  const match = /^Bearer ((\d{10})\.[\w-]{22})\.([\w-]{43})$/.exec(header ?? "");
  if (!c || !match || Number(match[2]) <= Math.floor(now / 1000)) return false;
  return timingSafeEqual(Buffer.from(sign(c, match[1])), Buffer.from(match[3]));
}
