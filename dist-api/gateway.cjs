"use strict";

// apps/api/src/bootstrap.ts
var import_env = require("@next/env");
var import_node_fs = require("node:fs");
process.env.TZ = "Asia/Yangon";
if (process.env.API_ENV_FILE) {
  (0, import_env.processEnv)([{ path: process.env.API_ENV_FILE, contents: (0, import_node_fs.readFileSync)(process.env.API_ENV_FILE, "utf8") }], process.cwd());
} else {
  (0, import_env.loadEnvConfig)(process.cwd(), process.env.NODE_ENV !== "production");
}

// apps/api/src/gateway.ts
var import_node_http = require("node:http");
var import_node_https = require("node:https");

// apps/api/src/contracts.ts
var SERVICES = ["core", "operations", "finance", "integration", "notifications"];
var RESOURCE_OWNERS = {
  core: ["buildings", "floors", "units", "facilities", "unit-types", "unittypes", "resident-types", "staff-types", "document-types", "request-types", "residents", "family-members", "move-requests", "staff", "attendance", "shifts", "documents", "users", "roles", "access-logs", "panoramas"],
  operations: ["technicians", "maintenance-requests", "work-orders", "preventive-tasks", "complaints", "parking-slots", "vehicles", "guest-parking", "parking-fees", "visitors", "visitor-passes", "deliveries", "visitor-approvals", "amenities", "gym-bookings", "pool-bookings", "meeting-bookings", "event-bookings"],
  finance: ["invoices", "maintenance-fees", "utility-bills", "late-fees", "payments", "refunds", "expenses", "financial-reports", "payment-types", "payment-methods", "utility-bill-types"],
  integration: [],
  notifications: ["announcements", "notices", "broadcasts", "feedback"]
};
function serviceForPath(path) {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] !== "api" || parts[1] === "auth") return null;
  if (parts[1] === "resources") {
    let name;
    try {
      name = decodeURIComponent(parts[2] ?? "");
    } catch {
      return null;
    }
    return SERVICES.find((service) => RESOURCE_OWNERS[service].includes(name)) ?? null;
  }
  if (parts[1] === "controllers" || path === "/api/mobile/controls") return "integration";
  if (parts[1] === "notifications" || ["/api/mobile/notifications", "/api/mobile/staff/notifications", "/api/mobile/staff/fcm-token", "/api/mobile/staff/test-push"].includes(path)) return "notifications";
  if (["billing", "payment"].includes(parts[1]) || /^\/api\/mobile\/(bills|payments|payment-methods|payment-portal)(\/|$)/.test(path) || path === "/api/reports/payment") return "finance";
  if (["service-tasks", "staff"].includes(parts[1]) || /^\/api\/mobile\/(amenities|bookings|invites|requests)(\/|$)/.test(path) || /^\/api\/mobile\/staff\/(requests|inventory|visitors)(\/|$)/.test(path) || /^\/api\/reports\/(maintenance|visitor|parking)$/.test(path)) return "operations";
  if (["backup", "buildings", "dashboard", "files", "health", "register", "reports", "server-info", "settings"].includes(parts[1]) || /^\/api\/mobile\/(login|me|password|home|staff-login|staff-logout)$/.test(path)) return "core";
  return null;
}

// apps/api/src/gateway.ts
var HOP = /* @__PURE__ */ new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"]);
function forwardedHeaders(headers) {
  const blocked = /* @__PURE__ */ new Set([...HOP, ...(headers.connection ?? "").split(",").map((v) => v.trim().toLowerCase())]);
  return Object.fromEntries(Object.entries(headers).filter(([key]) => !blocked.has(key)));
}
function upstreamsFromEnv() {
  return Object.fromEntries(SERVICES.map((service, i) => [service, process.env[`API_${service.toUpperCase()}_URL`] ?? `http://127.0.0.1:${4001 + i}`]));
}
function createGateway(upstreams, timeoutMs = 3e4) {
  const targets = Object.fromEntries(Object.entries(upstreams).map(([key, value]) => {
    const target = new URL(value);
    if (!["http:", "https:"].includes(target.protocol) || target.username || target.password || target.pathname !== "/" || target.search || target.hash) throw new Error(`Invalid upstream for ${key}`);
    return [key, target];
  }));
  return (0, import_node_http.createServer)((req, res) => {
    const fail = (status, error, service2) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ error, ...service2 ? { service: service2 } : {} }));
    };
    if (!req.url?.startsWith("/") || req.url.startsWith("//")) return fail(400, "Invalid URL");
    const url = new URL(req.url, "http://gateway.internal");
    if (["/health/live", "/health/ready"].includes(url.pathname)) {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ status: "ok", service: "gateway" }));
      return;
    }
    const service = serviceForPath(url.pathname);
    if (!service) return fail(404, "Not found");
    const target = targets[service];
    const upstream = (target.protocol === "https:" ? import_node_https.request : import_node_http.request)(new URL(url.pathname + url.search, target), {
      method: req.method,
      headers: { ...forwardedHeaders(req.headers), host: target.host }
    }, (incoming) => {
      res.writeHead(incoming.statusCode ?? 502, forwardedHeaders(incoming.headers));
      incoming.on("error", () => res.destroy());
      incoming.pipe(res);
    });
    upstream.setTimeout(timeoutMs, () => upstream.destroy(new Error("Upstream timeout")));
    upstream.on("error", () => fail(503, "Service temporarily unavailable", service));
    req.on("aborted", () => upstream.destroy());
    req.on("error", () => upstream.destroy());
    res.on("close", () => {
      if (!res.writableEnded) upstream.destroy();
    });
    req.pipe(upstream);
  });
}

// apps/api/src/lifecycle.ts
function listen(server, name, defaultPort, onClose) {
  const port = Number(process.env.PORT ?? process.env[`API_${name.toUpperCase()}_PORT`] ?? defaultPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid API port");
  const host = process.env.API_HOST ?? "127.0.0.1";
  server.requestTimeout = 12e4;
  server.headersTimeout = 15e3;
  server.listen(port, host, () => console.log(JSON.stringify({ service: name, host, port, status: "listening" })));
  server.on("error", () => {
    console.error(`${name}: listener failed`);
    process.exitCode = 1;
  });
  let stopping = false;
  for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      process.exit(1);
    }, 1e4);
    deadline.unref();
    server.close(() => {
      void (onClose?.() ?? Promise.resolve()).finally(() => {
        clearTimeout(deadline);
        process.exit(0);
      });
    });
    server.closeIdleConnections();
  });
}

// apps/api/src/gateway-main.ts
listen(createGateway(upstreamsFromEnv(), Number(process.env.API_UPSTREAM_TIMEOUT_MS ?? 3e4)), "gateway", 4e3);
//# sourceMappingURL=gateway.cjs.map
