import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { HttpError } from "@/lib/server/session";
import { prisma } from "@/lib/prisma";

// This pilot has a single receiver. Never infer its owner from a request parameter.
function settingsForPilot() {
  const unit = process.env.INTERCOM_PILOT_UNIT_ID?.trim();
  const password = process.env.INTERCOM_MOBILE_PASSWORD ?? "";
  const origin = process.env.NEXTAUTH_URL ?? "";
  const key = process.env.NEXTAUTH_SECRET;
  if (!unit || !key || !/^[a-zA-Z0-9]{32,64}$/.test(password)) return;
  let url: URL;
  try { url = new URL(origin); } catch { return; }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return;
  return { unit, password, url, key };
}

export const intercomConfigured = () => !!settingsForPilot();

// Resolve from the database on each authorization. Never guess between two receivers.
export async function intercomReceiver() {
  const unitId = process.env.INTERCOM_PILOT_UNIT_ID?.trim();
  if (!unitId) return;
  const rows = await prisma.resident.findMany({
    where: { unitId, status: "Active", phone: { not: null }, appPassword: { not: null } },
    select: { id: true, phone: true }, take: 2,
  });
  const phone = rows[0]?.phone?.trim();
  if (rows.length !== 1 || !phone) return;
  return { id: rows[0].id, unitId, phone };
}

async function config() {
  const settings = settingsForPilot();
  if (!settings) return;
  const receiver = await intercomReceiver();
  if (receiver && receiver.unitId === settings.unit) return { ...settings, resident: receiver.id };
}

type Config = NonNullable<Awaited<ReturnType<typeof config>>>;

export async function mobileIntercomEnabled(resident: string, unit: string) {
  if (unit !== process.env.INTERCOM_PILOT_UNIT_ID?.trim()) return false;
  const c = await config();
  return c?.resident === resident && c.unit === unit;
}

function sign(c: Config, body: string) {
  // Separate this capability from the resident bearer token and invalidate on reallocation.
  return createHmac("sha256", c.key)
    .update(JSON.stringify(["intercom-ws-v1", c.url.origin, c.unit, c.resident, c.password, body]))
    .digest("base64url");
}

export async function provisionIntercom(resident: string, unit: string, now = Date.now()) {
  const c = await config();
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

export async function intercomTicketOwner(header: string | null, now = Date.now()) {
  const match = /^Bearer ((\d{10})\.[\w-]{22})\.([\w-]{43})$/.exec(header ?? "");
  if (!match || Number(match[2]) <= Math.floor(now / 1000)) return;
  const c = await config();
  if (c && timingSafeEqual(Buffer.from(sign(c, match[1])), Buffer.from(match[3]))) return c.resident;
}

export async function validIntercomTicket(header: string | null, now = Date.now()) {
  return !!await intercomTicketOwner(header, now);
}
