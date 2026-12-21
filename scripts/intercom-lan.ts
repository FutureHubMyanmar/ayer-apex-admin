// Single-building pilot. Run from the project root with node --env-file=.env --import tsx.
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { request as upstream } from "node:http";
import type { Duplex } from "node:stream";
import { createHash } from "node:crypto";
import { pilotNetworks } from "./intercom-networks";
import { loadIntercomCA } from "./intercom-ca";
import { canUseDoorLogin, pilotDoorUnit } from "../src/lib/server/hikcentral/door-unit";

const host = process.env.INTERCOM_LAN_IP ?? "192.168.16.137";
if (!pilotNetworks()(host)) throw Error("Expected a building LAN address");
const port = 8443;
const origin = `https://${host}:${port}`;
const tls = (process.env.INTERCOM_TLS_DIR ?? ".local/mobile-lan-tls") + "/";
const db = new URL(process.env.DATABASE_URL!);
if (process.env.INTERCOM_DB_NAME) db.pathname = "/" + process.env.INTERCOM_DB_NAME;
const maxResidence = ["/max_residence", "/max_residence_demo_full"].includes(db.pathname);
if (!["localhost", "127.0.0.1"].includes(db.hostname) || (!maxResidence && db.pathname !== "/skyhaven")) throw Error("Local pilot database required");
db.hostname = "127.0.0.1";
db.port = process.env.INTERCOM_DB_PORT ?? "55432";
process.env.DATABASE_URL = db.href;
process.env.NEXTAUTH_URL = origin;
const clients = new Map<string, number[]>();
const permitted = pilotNetworks(process.env.INTERCOM_EXTRA_CLIENTS);
function allowed(ip: string, limit: number, kind: string) {
  const key = kind + ip;
  const recent = (clients.get(key) ?? []).filter(t => t > Date.now() - 60000);
  if (recent.length >= limit) return false;
  clients.set(key, [...recent, Date.now()]);
  return true;
}

async function main() {
  loadIntercomCA();
  const { prisma } = await import("../src/lib/prisma");
  const { normalizePhone, requireResident } = await import("../src/lib/server/mobile-auth");
  const { intercomConfigured, intercomReceiver, intercomTicketOwner } = await import("../src/lib/server/mobile-intercom");
  const login = await import("../src/app/api/mobile/login/route");
  const intercom = await import("../src/app/api/mobile/intercom/route");
  const threeCx = await import("../src/app/api/mobile/intercom/3cx/route");
  const door = await import("../src/app/api/mobile/access-control/door/route");
  const me = await import("../src/app/api/mobile/me/route");
  const residentQr = await import("../src/app/api/mobile/me/qr/route");
  const home = await import("../src/app/api/mobile/home/route");
  if (!intercomConfigured() ||
    readFileSync("deploy/asterisk-pilot/.env.mobile-password", "utf8").trim() !== process.env.INTERCOM_MOBILE_PASSWORD) {
    throw Error("Check the pilot mapping and PBX secret");
  }
  const routes: Record<string, (req: Request) => Promise<Response>> = {
    "POST /api/mobile/login": login.POST,
    "GET /api/mobile/me": me.GET,
    "GET /api/mobile/home": home.GET,
    "GET /api/mobile/intercom": intercom.GET,
    "GET /api/mobile/intercom/3cx": threeCx.GET,
    "POST /api/mobile/intercom": intercom.POST,
  };
  if (!maxResidence) {
    routes["GET /api/mobile/me/qr"] = residentQr.GET;
  }
  routes["POST /api/mobile/access-control/door"] = door.POST;
  const server = createServer({
    cert: readFileSync(tls + "server.pem"), key: readFileSync(tls + "server.key"),
    minVersion: "TLSv1.2", requestTimeout: 15000, headersTimeout: 10000,
  }, async (req, res) => {
    const ip = req.socket.remoteAddress ?? "";
    const path = req.url?.split("?")[0];
    const send = (status: number, body: unknown) => {
      if (path === "/api/mobile/intercom" || status === 403) {
        const reason = status === 403 ? (permitted(ip) ? "account" : "network") : "";
        console.info(new Date().toISOString(), "Pilot HTTP", req.method,
          path === "/api/mobile/intercom" ? "intercom" : "other", status, reason, ip);
      }
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(body));
    };
    try {
      if (!permitted(ip)) return send(403, { error: "Network outside pilot", clientIp: ip });
      if (!allowed(ip, 90, "http")) return send(429, { error: "Try later" });
      if (req.method === "GET" && (path === "/" || path === "/health")) {
        return send(200, { status: "ok" });
      }
      const handler = routes[req.method + " " + path];
      if (!handler) return send(404, { error: "Unknown pilot route" });
      const headers = { authorization: req.headers.authorization ?? "", "x-real-ip": ip, "content-type": "application/json" };
      const isLogin = handler === login.POST;
      if (isLogin && !allowed(ip, 6, "login")) return send(429, { error: "Try later" });
      let data = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        data += chunk;
        if (data.length > 8192) return send(413, { error: "Body too large" });
      }
      const input = new Request(origin + path, { method: req.method, headers, body: isLogin || handler === door.POST ? data : undefined });
      // Keep the independent door permission check in the door handler.
      const pilot = handler === door.POST ? undefined : await intercomReceiver();
      if (isLogin) {
        const payload = JSON.parse(data);
        const phone = typeof payload?.phone === "string" ? normalizePhone(payload.phone) : "";
        const unitId = pilotDoorUnit();
        const receiverLogin = pilot && phone === normalizePhone(pilot.phone);
        const doorLogin = !receiverLogin && phone && unitId && canUseDoorLogin(unitId) &&
          (await prisma.resident.findMany({
            where: { unitId, status: "Active", appPassword: { not: null }, phone: { not: null } },
            select: { phone: true },
          })).some(row => normalizePhone(row.phone!) === phone);
        if (!receiverLogin && !doorLogin) {
          return send(401, { error: "Wrong phone number or password" });
        }
      } else if (handler !== door.POST) {
        const resident = await requireResident(input);
        if (!pilot || resident.id !== pilot.id || resident.unitId !== pilot.unitId) return send(403, { error: "Outside pilot" });
      }
      const result = await handler(input);
      if (handler === residentQr.GET && result.ok) {
        res.writeHead(result.status, Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
        return;
      }
      const body = await result.json();
      if (isLogin && result.ok && !canUseDoorLogin(body.resident?.unit?.id) &&
        (!pilot || body.resident?.id !== pilot.id || (await intercomReceiver())?.id !== pilot.id)) {
        return send(403, { error: "Outside pilot" });
      }
      send(result.status, body);
    } catch (error) {
      if (error instanceof SyntaxError) return send(400, { error: "Invalid JSON" });
      if ((error as { status?: number })?.status === 401) return send(401, { error: "Sign in again" });
      send(503, { error: "Pilot unavailable" });
    }
  });
  server.on("upgrade", async (req, socket: Duplex, head) => {
    const deny = (reason: string) => socket.end("HTTP/1.1 " + reason + "\r\nConnection: close\r\n\r\n");
    socket.on("error", () => socket.destroy());
    if (!permitted(req.socket.remoteAddress ?? "")) return deny("403 Forbidden");
    if (req.method !== "GET" || req.url !== "/intercom/ws" || req.headers.upgrade?.toLowerCase() !== "websocket" ||
        req.headers["sec-websocket-protocol"] !== "sip" || req.headers["sec-websocket-version"] !== "13") return deny("400 Bad Request");
    const key = req.headers["sec-websocket-key"];
    if (typeof key !== "string" || !/^[A-Za-z0-9+/]{22}==$/.test(key)) return deny("400 Bad Request");
    if (!allowed(req.socket.remoteAddress ?? "", 20, "ws")) return deny("401 Unauthorized");
    const owner = await intercomTicketOwner(req.headers.authorization ?? null).catch(() => undefined);
    if (!owner || socket.destroyed) return deny("401 Unauthorized");
    const proxy = upstream({ host: "127.0.0.1", port: 8088, path: "/ws", agent: false,
      headers: { Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Protocol": "sip",
        "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": key } });
    const timeout = setTimeout(() => proxy.destroy(), 5000);
    proxy.once("error", () => deny("502 Bad Gateway"));
    proxy.once("response", response => { response.resume(); deny("502 Bad Gateway"); });
    proxy.once("upgrade", async (res, peer, extra) => {
      clearTimeout(timeout);
      peer.on("error", () => peer.destroy());
      if ((await intercomReceiver().catch(() => undefined))?.id !== owner) {
        peer.destroy();
        return deny("401 Unauthorized");
      }
      const accept = createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
      if (peer.destroyed || socket.destroyed || res.headers["sec-websocket-accept"] !== accept || res.headers["sec-websocket-protocol"] !== "sip") {
        peer.destroy();
        return deny("502 Bad Gateway");
      }
      const expiry = setTimeout(() => peer.destroy(), 3600000);
      // A registered SIP connection outlives its upgrade ticket. Revoke it on move-out.
      const recheck = async () => {
        const current = await intercomReceiver().catch(() => undefined);
        if (current?.id !== owner) peer.destroy();
        else if (!peer.destroyed) timer = setTimeout(recheck, 3000);
      };
      let timer = setTimeout(recheck, 3000);
      peer.once("close", () => { clearTimeout(timer); clearTimeout(expiry); socket.destroy(); });
      socket.once("close", () => peer.destroy());
      socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: sip\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
      if (extra.length) socket.write(extra);
      if (head.length) peer.write(head);
      socket.pipe(peer).pipe(socket);
    });
    proxy.end();
  });
  server.listen(port, host, () => console.log("Sky Haven mobile pilot listening on", origin));
}
main().catch(error => { console.error("Pilot startup failed", error.code ?? error.name); process.exit(1); });
